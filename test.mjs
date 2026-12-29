import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import * as XLSX from "@e965/xlsx";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
const url = process.env.TEST_URL || "http://localhost:8787/";
async function api(path, b) {
  const r = await fetch(
    url + "api/" + path,
    b
      ? { method: "POST", headers: { "x-roy": "1" }, body: JSON.stringify(b) }
      : {},
  );
  if (!r.ok) throw Error(await r.text());
  return r.json();
}
const info = await api("info");
assert(info.local && info.test);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(6000);
p.on("pageerror", console.error);
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
const act = (a) =>
  p
    .locator('[data-act="' + a + '"]')
    .first()
    .click();
const fill = (name, t) => p.fill("[name=" + name + "]", t);
const stamp = Date.now(),
  name = "ניסיון " + stamp;
try {
  await p.goto(url);
  await p.waitForSelector(".agent");
  await p.waitForTimeout(350);
  await p.screenshot({ path: "/tmp/home.png" });
  for (const a of ["ברק", "רועי", "רותי"]) {
    await p.locator(".agent").filter({ hasText: a }).first().click();
    await p.waitForSelector("#search");
    await act("home");
  }
  await act("admin");
  await act("catalog");
  await p.setInputFiles("#file", {
    name: "test.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("שם מוצר,מקט,ברקוד\nאריזת ניסיון,00123,000555"),
  });
  await act("import");
  await p.waitForSelector("#progress:not(:empty)");
  assert.equal((await api("products?q=000555"))[0].sku, "00123");
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ["שם המוצר", "מק״ט", "ברקוד", "יחידת מידה"],
    ["ניסיון אקסל", "000777", "000099", "בודד"],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, "מוצרים");
  await p.setInputFiles("#file", {
    name: "test.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: XLSX.write(wb, { type: "buffer", bookType: "xlsx" }),
  });
  await act("import");
  await p.waitForSelector("[data-act=import]:enabled");
  assert.equal((await api("products?q=000777"))[0].barcode, "000099");
  await act("home");
  await act("agent");
  await act("new");
  await fill("name", name);
  await fill("address", "תל אביב");
  await fill("phone", "0501234567");
  await p.click("form button");
  await p.waitForSelector("#items");
  await act("customers");
  await p.fill("#search", name);
  await p.waitForSelector("#results button");
  await act("choose");
  assert((await p.innerText("main")).includes("0501234567"));
  for (const term of ["אריזת", "00123"]) {
    await p.fill("#search", term);
    await p.waitForSelector("#results select");
    if (term === "00123") await p.selectOption("#results select", "בודד");
    await p.fill("#results input", term === "00123" ? "4" : "2");
    await act("add");
  }
  assert.equal(await p.locator("#items .item").count(), 2);
  assert.deepEqual(await p.locator("#sum b").allTextContents(), ["2", "4"]);
  await p.fill("textarea", String(stamp));
  await p.waitForFunction(() =>
    document.querySelector("#saved")?.textContent.includes("נשמרה"),
  );
  await p.reload();
  await act("agent");
  await p
    .locator("#drafts .row")
    .filter({ hasText: name + " · 2" })
    .locator("button")
    .click();
  await p.setViewportSize({ width: 375, height: 812 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const download = p.waitForEvent("download", { timeout: 15000 });
  await act("send");
  const file = await download;
  assert.equal(
    file.suggestedFilename(),
    name + " - תעודת משלוח " + String(info.last + 1).padStart(6, "0") + ".pdf",
  );
  await file.saveAs("/tmp/test.pdf");
  const pdf = await PDFDocument.load(await readFile("/tmp/test.pdf"));
  assert.equal(pdf.getPageCount(), 2);
  const docs = await api("orders");
  const data = JSON.parse(docs[0].data);
  assert(docs[0].ready);
  assert.equal(data.notes, String(stamp));
  const saved = await fetch(url + "api/pdf?num=" + docs[0].num);
  assert(
    Buffer.from(await saved.arrayBuffer()).equals(
      await readFile("/tmp/test.pdf"),
    ),
  );
  const agents = ["ברק", "רועי", "רותי"];
  for (const agent of agents) {
    const found = await api(
      "customers?" + new URLSearchParams({ agent, q: name }),
    );
    assert.equal(found.length, agent === "ברק" ? 1 : 0);
    const history = await api(
      "orders?" + new URLSearchParams({ agent, q: name }),
    );
    assert.equal(history.length, agent === "ברק" ? 1 : 0);
  }
  await assert.rejects(api("customer", { ...data.customer, agent: "רועי" }));
  await assert.rejects(
    api("draft", { ...data, id: crypto.randomUUID(), agent: "רועי" }),
  );
  const orders = await Promise.all(
    agents.map(async (agent) => ({
      ...data,
      agent,
      id: crypto.randomUUID(),
      customer:
        agent === "ברק"
          ? data.customer
          : await api("customer", { ...data.customer, id: undefined, agent }),
    })),
  );
  assert.equal(new Set(orders.map((o) => o.customer.id)).size, 3);
  for (const o of orders) {
    const found = await api(
      "customers?" + new URLSearchParams({ agent: o.agent, q: name }),
    );
    assert.deepEqual(
      found.map((c) => c.id),
      [o.customer.id],
    );
    await assert.rejects(api("customer", { ...o.customer, id: undefined }));
  }
  const numbers = await Promise.all(
    [...orders, ...orders].map((o) => api("send", o).then((r) => r.num)),
  );
  assert.deepEqual(numbers.slice(0, 3), numbers.slice(3));
  assert.deepEqual(
    [...new Set(numbers)].sort((a, b) => a - b),
    [2, 3, 4].map((n) => info.last + n),
  );
  console.log("Concurrent sends", numbers);
  await act("customers");
  await act("history");
  await p.waitForSelector("details");
  assert.equal(await p.locator('select[name="agent"]').count(), 0);
  assert.equal(
    await p.locator("#docs .item").filter({ hasText: "רותי ·" }).count(),
    0,
  );
  for (const a of ["csv", "xlsx"]) {
    const dl = p.waitForEvent("download");
    await act(a);
    const path = await (await dl).path();
    const contents = await readFile(path);
    if (a === "csv") assert(contents.toString().includes("00123"));
    else {
      const sheet = XLSX.read(contents).Sheets["תעודות"];
      assert.equal(sheet.I2.v, "00123");
      assert.equal(sheet.K2.v, "קרטון");
      assert.equal(sheet.K3.v, "בודד");
    }
  }
  for (const count of [1, 2, 10, 14, 15, 24, 25, 28, 29]) {
    const result = await p.evaluate(
      async ({ data, count }) => {
        const { documentFile } = await import("/pdf.js");
        data.items = Array(count).fill(data.items[0]);
        const labels = [],
          fn = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (...args) {
          labels.push(args[0]);
          return fn.apply(this, args);
        };
        const bytes = await documentFile(data, "000001", "2026-01-02", false);
        CanvasRenderingContext2D.prototype.fillText = fn;
        const doc = await PDFLib.PDFDocument.load(bytes);
        return [
          doc.getPageCount(),
          doc.getPage(0).getSize(),
          labels.filter((x) => ["מקור", "העתק"].includes(x)),
          labels.some((x) => ["ברק", "רועי", "רותי"].includes(x)),
        ];
      },
      { data, count },
    );
    console.log(count, result);
    assert.equal(result[0], 2 * Math.ceil(count / 14));
    assert.equal(result[1].width, 595.28);
    assert(!result[3]);
    assert.deepEqual(
      result[2],
      ["מקור", "העתק"].flatMap((kind) =>
        Array(Math.ceil(count / 14)).fill(kind),
      ),
    );
  }
  await p.evaluate(() => {
    const fn = URL.createObjectURL;
    URL.createObjectURL = (b) => {
      window.lastBlob = b;
      return fn(b);
    };
  });
  await p
    .locator(".item")
    .filter({ hasText: "ברק" })
    .filter({ hasText: name })
    .last()
    .locator("[data-act=print]")
    .first()
    .click();
  await p.waitForFunction(() => !!window.lastBlob);
  assert.equal(
    await p.evaluate(async () =>
      (
        await PDFLib.PDFDocument.load(await window.lastBlob.arrayBuffer())
      ).getPageCount(),
    ),
    1,
  );
  await act("home");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log("Passed");
} catch (e) {
  console.log((await p.innerText("body")).slice(-500));
  throw e;
} finally {
  await browser.close();
}
