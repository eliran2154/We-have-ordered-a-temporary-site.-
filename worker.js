import { setupPage } from "./access-setup.js";
import demo from "./demo.sql";
import schema from "./schema.sql";
import { createRemoteJWKSet, jwtVerify } from "jose";
let keys;
const sampleName = "אקונומיקה 4 ליטר טאצ'";
const agents = ["ברק", "רועי", "רותי"];
function check(ok, message = "פרטים חסרים או שגויים", status = 400) {
  if (!ok) throw new Response(message, { status });
}
const valid = (s) => typeof s === "string" && s.trim() && s.length <= 500;
const uuid = (s) => typeof s === "string" && /^[a-f0-9-]{36}$/.test(s);
const customer = (c) =>
  c &&
  [c.name, c.address, c.phone].every(valid) &&
  typeof c.code === "string" &&
  c.code.length <= 80;
const identity = (c) =>
  c.name.toLowerCase().replace(/\s/g, "") + "|" + c.phone.replace(/\D/g, "");
const product =
  "INSERT INTO products(sku,name,barcode,category,unit,pack) VALUES(?,?,?,?,?,?) ON CONFLICT(sku) DO UPDATE SET name=excluded.name,barcode=excluded.barcode,category=excluded.category,unit=excluded.unit,pack=excluded.pack";
const cols =
  "num,id,agent,created,day,data,entered,canceled,pdf IS NOT NULL AS ready";
async function handle(r, e) {
  const u = new URL(r.url),
    path = u.pathname.slice(5),
    q = u.searchParams,
    local =
      e.LOCAL === "yes" && ["localhost", "127.0.0.1"].includes(u.hostname);
  const direct = !local && e.MODE === "test" && e.DIRECT_ENTRY === "yes";
  let email = local ? "local" : null;
  if (!local && !direct) {
    const issuer = "https://" + e.TEAM + ".cloudflareaccess.com";
    if ((!e.TEAM || !e.AUD) && u.pathname === "/" && r.method === "GET")
      return setupPage(r);
    check(e.TEAM && e.AUD, "נדרשת הגדרת גישה", 403);
    try {
      keys ??= createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
      email = (
        await jwtVerify(r.headers.get("Cf-Access-Jwt-Assertion"), keys, {
          issuer,
          audience: e.AUD,
          algorithms: ["RS256"],
        })
      ).payload.email.toLowerCase();
    } catch {
      throw new Response("גישה חסומה", { status: 403 });
    }
  }
  if (!u.pathname.startsWith("/api/")) return e.ASSETS.fetch(r);
  const admin =
    local ||
    (!!email &&
      (e.ADMINS || "")
        .toLowerCase()
        .split(",")
        .map((x) => x.trim())
        .includes(email));
  const test = local || e.MODE !== "live";
  const write = r.method === "POST";
  check(
    r.method === "GET" || (write && r.headers.get("x-roy") === "1"),
    "גישה חסומה",
    403,
  );
  const stmt = (sql, ...args) => e.DB.prepare(sql).bind(...args);
  const all = async (...a) => (await stmt(...a).all()).results;
  const first = (...a) => stmt(...a).first();
  const body = write && path !== "chunk" ? await r.json() : {};
  const b = body,
    now = Date.now(),
    offset = Math.max(0, Number(q.get("offset")) || 0),
    s = (q.get("q") || "").trim().toLowerCase();
  if (!write) {
    switch (path) {
      case "info":
        // Initialize an empty D1 binding when the first client opens the site.
        if (
          !(await first(
            "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='orders'",
          ))
        ) {
          const statements = (direct ? schema + "\n" + demo : schema)
            .split(";")
            .map((sql) => sql.trim())
            .filter(Boolean);
          await e.DB.batch(statements.map((sql) => stmt(sql)));
        }
        if (direct || local) {
          await stmt(
            "INSERT OR IGNORE INTO products (sku,name,barcode,category,unit,pack) VALUES ('',?,'','ניסיון','קרטון','')",
            sampleName,
          ).run();
        }
        return {
          admin,
          direct,
          test,
          local,
          last: (await first("SELECT max(num) n FROM orders")).n || 0,
        };
      case "customers":
        return all(
          "SELECT * FROM customers WHERE instr(lower(name||' '||phone||' '||code),?) ORDER BY id DESC LIMIT 50 OFFSET ?",
          s,
          offset,
        );
      case "products":
        return all(
          "SELECT * FROM products WHERE instr(lower(name||' '||sku||' '||barcode),?) ORDER BY sku LIMIT 50 OFFSET ?",
          s,
          offset,
        );
      case "drafts":
        return all(
          "SELECT * FROM drafts WHERE agent=? ORDER BY updated DESC",
          q.get("agent"),
        );
      case "orders":
        return all(
          "SELECT " +
            cols +
            " FROM orders WHERE instr(lower(json_extract(data,'$.customer.name')||' '||printf('%06d',num)||' '||num),?) AND (?='' OR agent=?) AND (?='' OR day=?) AND (?='' OR entered=?) ORDER BY num DESC LIMIT 50 OFFSET ?",
          s,
          ...["agent", "day", "entered"].flatMap((k) => [
            q.get(k) || "",
            q.get(k) || "",
          ]),
          offset,
        );
      case "pdf": {
        const rows = await all(
          "SELECT bytes FROM chunks WHERE upload=(SELECT pdf FROM orders WHERE num=?) ORDER BY part",
          q.get("num"),
        );
        check(rows.length, "טרם נוצר קובץ", 404);
        const bytes = new Uint8Array(
          rows.reduce((n, x) => n + x.bytes.length, 0),
        );
        let pos = 0;
        for (const row of rows) {
          bytes.set(row.bytes, pos);
          pos += row.bytes.length;
        }
        return new Response(bytes, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": "attachment",
          },
        });
      }
      case "backup":
        check(admin, "אין הרשאה", 403);
        check(
          [
            "orders",
            "drafts",
            "customers",
            "products",
            "audit",
            "chunks",
          ].includes(q.get("table")),
        );
        return all(
          "SELECT " +
            (q.get("table") === "chunks"
              ? "upload,part,hex(bytes) AS hex"
              : "*") +
            " FROM " +
            q.get("table") +
            " ORDER BY rowid LIMIT " +
            (q.get("table") === "chunks" ? 1 : 50) +
            " OFFSET ?",
          offset,
        );
    }
  } else {
    if (path === "customer") {
      check(customer(b) && b.phone.replace(/\D/g, "").length >= 7);
      const values = [b.name, b.address, b.phone, b.code, identity(b)];
      return b.id
        ? first(
            "UPDATE customers SET name=?,address=?,phone=?,code=?,identity_key=? WHERE id=? RETURNING *",
            ...values,
            b.id,
          )
        : first(
            "INSERT INTO customers(name,address,phone,code,identity_key) VALUES(?,?,?,?,?) RETURNING *",
            ...values,
          );
    }
    if (path === "draft" || path === "send") {
      check(
        uuid(b.id) &&
          agents.includes(b.agent) &&
          customer(b.customer) &&
          Array.isArray(b.items) &&
          typeof b.notes === "string" &&
          b.notes.length <= 1000,
      );
      check(
        b.items.every(
          (i) =>
            valid(i.name) &&
            (valid(i.sku) ||
              ((direct || local) && i.sku === "" && i.name === sampleName)) &&
            ["קרטון", "בודד"].includes(i.unit) &&
            Number.isSafeInteger(i.qty) &&
            i.qty > 0 &&
            i.qty <= 999999,
        ),
      );
      const data = JSON.stringify({
        customer: b.customer,
        items: b.items,
        notes: b.notes,
        test,
        contact: e.CONTACT || "",
        bank: e.BANK_DETAILS || "",
      });
      check(data.length < 400000, "ההזמנה גדולה מדי");
      if (path === "draft") {
        await stmt(
          "INSERT INTO drafts SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE id=?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=excluded.updated",
          b.id,
          b.agent,
          data,
          now,
          b.id,
        ).run();
        return true;
      }
      check(b.items.length, "יש להוסיף מוצר");
      const day = new Date(now).toLocaleDateString("sv-SE", {
        timeZone: "Asia/Jerusalem",
      });
      const res = await e.DB.batch([
        stmt(
          "INSERT INTO orders(id,agent,created,day,data) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE id=?)",
          b.id,
          b.agent,
          now,
          day,
          data,
          b.id,
        ),
        stmt("DELETE FROM drafts WHERE id=?", b.id),
        stmt("SELECT " + cols + " FROM orders WHERE id=?", b.id),
      ]);
      return res[2].results[0];
    }
    if (path === "chunk") {
      const id = q.get("id"),
        part = Number(q.get("part")),
        buf = await r.arrayBuffer();
      check(
        uuid(id) &&
          Number.isInteger(part) &&
          part >= 0 &&
          buf.byteLength <= 500000,
      );
      await stmt(
        "INSERT INTO chunks SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE pdf=?)",
        id,
        part,
        buf,
        id,
      ).run();
      return true;
    }
    if (path === "finish") {
      check(uuid(b.id) && b.count > 0);
      await stmt(
        "UPDATE orders SET pdf=? WHERE num=? AND pdf IS NULL AND (SELECT CASE WHEN min(part)=0 AND max(part)=count(*)-1 THEN count(*) ELSE 0 END FROM chunks WHERE upload=?)=?",
        b.id,
        b.num,
        b.id,
        b.count,
      ).run();
      return !!(await first("SELECT pdf FROM orders WHERE num=?", b.num))?.pdf;
    }
    check(admin, "אין הרשאת ניהול", 403);
    if (path === "import") {
      check(Array.isArray(b) && b.length > 0 && b.length <= 80);
      await e.DB.batch(
        b.map((p) => {
          check(valid(p.sku) && valid(p.name));
          return stmt(
            product,
            p.sku,
            p.name,
            p.barcode || "",
            p.category || "",
            p.unit || "",
            p.pack || "",
          );
        }),
      );
      return true;
    }
    if (path === "status") {
      check(["entered", "canceled"].includes(b.key));
      await e.DB.batch([
        stmt(
          "UPDATE orders SET " + b.key + "=? WHERE num=?",
          b.value ? 1 : 0,
          b.num,
        ),
        stmt(
          "INSERT INTO audit VALUES(?,?,?,?)",
          b.num,
          email,
          now,
          JSON.stringify(b),
        ),
      ]);
      return true;
    }
    if (path === "restore") {
      check(
        b.table !== "orders" ||
          b.rows.every((row) => JSON.parse(row.data).test === test),
      );
      const fields = {
        customers: "id,name,address,phone,code,identity_key",
        products: "sku,name,barcode,category,unit,pack",
        drafts: "id,agent,data,updated",
        orders: "num,id,agent,created,day,data,entered,canceled,pdf",
        chunks: "upload,part,bytes",
        audit: "num,actor,at,action",
      };
      check(Object.hasOwn(fields, b.table) && b.rows.length <= 50);
      const names = fields[b.table].split(",");
      await e.DB.batch(
        b.rows.map((row) =>
          stmt(
            "INSERT OR IGNORE INTO " +
              b.table +
              " (" +
              fields[b.table] +
              ") VALUES(" +
              names.map(() => "?").join(",") +
              ")",
            ...names.map((k) =>
              k === "bytes"
                ? Uint8Array.from(row.hex.match(/../g), (x) => parseInt(x, 16))
                    .buffer
                : row[k],
            ),
          ),
        ),
      );
      return true;
    }
  }
  throw new Response("לא נמצא", { status: 404 });
}
export default {
  async fetch(r, e) {
    try {
      const result = await handle(r, e);
      if (result instanceof Response) {
        const response = new Response(result.body, result);
        response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
        response.headers.set("X-Content-Type-Options", "nosniff");
        response.headers.set("X-Frame-Options", "SAMEORIGIN");
        response.headers.set("Cache-Control", "private, no-store");
        return response;
      }
      return Response.json(result, {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (err) {
      if (err instanceof Response) return err;
      if (String(err).includes("UNIQUE"))
        return new Response("הרשומה כבר קיימת. יש לבדוק כפילויות.", {
          status: 409,
        });
      console.error(err.message);
      return new Response("שגיאה בשמירה או בקריאה. נסו שוב", { status: 500 });
    }
  },
};
