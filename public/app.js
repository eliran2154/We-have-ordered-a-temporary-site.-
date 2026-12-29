import { portrait, shield, arrow } from "./art.js";
import { documentFile } from "./pdf.js";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  agents = ["ברק", "רועי", "רותי"],
  units = ["קרטון", "בודד"];
let info,
  agent,
  order,
  screen,
  view = 0,
  timer,
  pending = Promise.resolve(),
  list = [],
  docs = [],
  filters = {},
  searchId = 0;
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const num = (n) => String(n).padStart(6, "0");
const btn = (a, t, c = "", i = "") =>
  `<button class="${c}" data-act="${a}" data-i="${i}">${t}</button>`;
const opts = (arr, v) =>
  arr
    .map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
const search = (hint) =>
  `<input class="wide spaced" type="search" id="search" placeholder="${hint}" autocomplete="off"><div id="results"></div>`;
const heading = (t, back = "home") =>
  `<div class="row">${btn(back, "→ חזרה", "link")}<h1 class="push">${t}</h1></div>`;
const total = (items) =>
  units
    .map(
      (u, i) =>
        "סה״כ " +
        (i ? "בודדים" : "קרטונים") +
        " <b>" +
        items.reduce((n, x) => n + (x.unit === u ? x.qty : 0), 0) +
        "</b>",
    )
    .join("　 |　 ");
function toast(t) {
  clearTimeout(timer);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 5000);
}
const fail = (e) => toast(e.message || "אירעה תקלה");
async function api(path, b) {
  const raw = b instanceof Uint8Array;
  const r = await fetch(
    "/api/" + path,
    b === undefined
      ? {}
      : {
          method: "POST",
          headers: { "x-roy": "1" },
          body: raw ? b : JSON.stringify(b),
        },
  );
  if (r.redirected) throw Error("יש להתחבר מחדש");
  if (!r.ok) throw Error((await r.text()).slice(0, 120));
  return path.startsWith("pdf?") ? r.blob() : r.json();
}
function page(name, html) {
  screen = name;
  view++;
  searchId++;
  app.className = name === "home" ? "landing" : "";
  $("#nav").innerHTML =
    (agent ? btn("home", agent + " · החלפה", "link") : "") +
    (info.admin ? btn("admin", shield + "ניהול") : "");
  app.innerHTML = html;
  scrollTo(0, 0);
}
function home() {
  list = [];
  docs = [];
  drafts = [];
  filters = {};
  agent = null;
  order = null;
  page(
    "home",
    `<img class="parcel" src="/parcel.svg" alt=""><h1>בחירת סוכן</h1><p>בחרו את השם שלכם כדי להתחיל לעבוד</p><div class="agents">${agents.map((a, i) => btn("agent", portrait(i) + a + '<span class="enter">כניסה ' + arrow + "</span>", "agent", i)).join("")}</div>`,
  );
}
function localDrafts() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith("roy:"))
    .map((k) => JSON.parse(localStorage[k]))
    .filter((d) => d.agent === agent);
}
let drafts = [];
async function customers(change = false) {
  page(
    change ? "change" : "customers",
    heading(change ? "שינוי לקוח" : "בחירת לקוח", change ? "edit" : "home") +
      `<div class="row spaced">${btn("new", "＋ לקוח חדש", "primary")}${!change ? btn("history", "היסטוריית הזמנות") : ""}</div><div id="drafts"></div><section class="panel"><h2>לקוחות</h2>${search("חיפוש לפי שם, מספר לקוח או טלפון")}</section>`,
  );
  const v = view;
  lookup().catch(fail);
  if (!change) {
    const saved = await api("drafts?agent=" + encodeURIComponent(agent));
    if (v !== view) return;
    const m = new Map(
      saved.map((d) => [d.id, { ...JSON.parse(d.data), id: d.id, agent }]),
    );
    for (const d of localDrafts()) m.set(d.id, d);
    drafts = [...m.values()];
    if (drafts.length)
      $("#drafts").innerHTML =
        '<section class="panel"><h2>טיוטות</h2>' +
        drafts
          .map(
            (d, i) =>
              `<div class="row item"><b class="push">${esc(d.customer.name)} · ${d.items.length} שורות</b>${btn("resume", "המשך טיוטה", "", i)}</div>`,
          )
          .join("") +
        "</section>";
  }
}
const customerInfo = (c) =>
  `<b>${esc(c.name)}</b><div class="muted">${esc(c.address)} · ${esc(c.phone)} ${c.code ? " · " + esc(c.code) : ""}</div>`;
function controls(p, i, add = false) {
  return `<div class="row controls"><select aria-label="יחידת מידה">${opts(units, p.unit)}</select>${btn("plus", "＋", "", i)}<input aria-label="כמות" class="qty" type="number" min="1" max="999999" value="${esc(p.qty || 1)}">${btn("minus", "−", "", i)}${add ? btn("add", "הוספה", "dark", i) : btn("up", "↑", "", i) + btn("down", "↓", "", i) + btn("remove", "×", "danger", i)}</div>`;
}
const productInfo = (p) =>
  `<b>${esc(p.name)}</b><div class="muted">${p.sku ? `מק״ט <bdi>${esc(p.sku)}</bdi>` : "ללא מק״ט ·"} ${esc(p.category)} ${p.pack ? " · " + esc(p.pack) + " בקרטון" : ""}</div>`;
async function lookup(more = false) {
  const id = ++searchId,
    prod = ["edit", "catalog"].includes(screen),
    term = $("#search").value;
  if (!term && screen === "edit") {
    $("#results").innerHTML = "";
    return;
  }
  const rows = await api(
    (prod ? "products" : "customers") +
      "?" +
      new URLSearchParams({
        agent: screen === "clients" || prod ? "" : agent,
        q: term,
        offset: more ? list.length : 0,
      }),
  );
  if (id !== searchId) return;
  list = more ? list.concat(rows) : rows;
  $("#results").innerHTML =
    list
      .map(
        (p, i) =>
          `<div class="row item" data-index="${i}"><div class="title">${prod ? productInfo(p) : customerInfo(p)}${screen === "clients" ? esc(p.agent || "ללא שיוך") : ""}</div>${prod ? (screen === "edit" ? controls(p, i, true) : btn("product", "עריכה", "", i)) : (screen === "clients" ? "" : btn("choose", "בחירה", "dark", i)) + btn("customer", "עריכה", "", i)}</div>`,
      )
      .join("") + (rows.length === 50 ? btn("more", "עוד תוצאות") : "") ||
    '<p class="spaced muted">לא נמצאו תוצאות</p>';
}
let backTo;
function form(p = {}, prod = false) {
  backTo = screen;
  const fields = prod
    ? {
        name: "שם המוצר",
        sku: "מק״ט",
        barcode: "ברקוד",
        category: "קטגוריה",
        unit: "יחידת מידה",
        pack: "יחידות בקרטון",
      }
    : {
        name: "שם הלקוח או העסק",
        address: "כתובת אספקה",
        phone: "טלפון",
        code: "מספר לקוח (אופציונלי)",
      };
  page(
    "form",
    heading(prod ? "עריכת מוצר" : p.id ? "עריכת לקוח" : "לקוח חדש", "return") +
      `<form class="panel"><div class="grid">${Object.entries(fields)
        .map(
          ([k, t]) =>
            `<label>${t}<input name="${k}" value="${esc(p[k])}" ${k === "sku" ? "readonly" : ""} ${["name", "address", "phone"].includes(k) ? "required" : ""}></label>`,
        )
        .join(
          "",
        )}${backTo === "clients" && !p.agent ? `<label>סוכן<select name="agent" required><option value="">בחירת סוכן</option>${opts(agents)}</select></label>` : ""}</div><button class="primary spaced">שמירה</button></form>`,
  );
  $("form").onsubmit = async (ev) => {
    ev.preventDefault();
    const el = ev.currentTarget,
      submitButton = el.querySelector("button"),
      data = Object.fromEntries(new FormData(el));
    submitButton.disabled = true;
    try {
      if (prod) {
        await api("import", [data]);
        return catalog();
      }
      const c = await api("customer", {
        ...data,
        id: p.id,
        agent: backTo === "clients" ? p.agent || data.agent : agent,
      });
      if (!el.isConnected) return;
      if (backTo === "clients") return clients();
      if (!p.id) return choose(c);
      if (order?.customer.id === p.id) {
        order.customer = c;
        save();
      }
      await customers(backTo === "change");
    } catch (e) {
      fail(e);
    } finally {
      submitButton.disabled = false;
    }
  };
}
function choose(c) {
  if (screen === "change" || (screen === "form" && backTo === "change"))
    order.customer = c;
  else
    order = {
      id: crypto.randomUUID(),
      agent,
      customer: c,
      items: [],
      notes: "",
    };
  edit();
  save();
}
function save() {
  const snapshot = structuredClone(order);
  localStorage["roy:" + order.id] = JSON.stringify(snapshot);
  const v = view;
  if ($("#saved")) $("#saved").textContent = "שומר…";
  pending = pending
    .then(() => api("draft", snapshot))
    .then(() => {
      if (localStorage["roy:" + snapshot.id] === JSON.stringify(snapshot))
        localStorage.removeItem("roy:" + snapshot.id);
      if (v === view && $("#saved")) $("#saved").textContent = "✓ טיוטה נשמרה";
    })
    .catch(() => {
      if (v === view && $("#saved"))
        $("#saved").textContent = "נשמר במכשיר בלבד";
    });
}
function edit() {
  page(
    "edit",
    heading("יצירת הזמנה", "customers") +
      `<section class="panel row"><div class="title">${customerInfo(order.customer)}</div>${btn("change", "שינוי לקוח")}</section><section class="panel"><h2>הוספת מוצרים</h2>${search("חיפוש מוצר לפי שם, מק״ט או ברקוד")}</section><section class="panel"><div class="row"><h2 class="push">מוצרים בהזמנה</h2><small id="saved"></small></div><div id="items"></div><label>הערות להזמנה<textarea maxlength="1000">${esc(order.notes)}</textarea></label><div class="summary" id="sum"></div>${btn("send", "שלח הזמנה " + arrow, "wide primary send")}</section>`,
  );
  items();
}
function items() {
  $("#items").innerHTML =
    order.items
      .map(
        (p, i) =>
          `<div class="item row" data-index="${i}"><div class="title">${productInfo(p)}</div>${controls(p, i)}</div>`,
      )
      .join("") || '<p class="muted spaced">עדיין לא נוספו מוצרים</p>';
  $("#sum").innerHTML = total(order.items);
}
function update(el) {
  const row = el.closest("[data-index]");
  if (!row || !row.closest("#items")) return;
  const p = order.items[row.dataset.index];
  p.unit = row.querySelector("select").value;
  p.qty = Math.min(
    999999,
    Math.max(1, Math.floor(+row.querySelector("input").value) || 1),
  );
  $("#sum").innerHTML = total(order.items);
  save();
}
let delay;
app.oninput = (e) => {
  const t = e.target;
  if (t.id === "search") {
    clearTimeout(delay);
    searchId++;
    delay = setTimeout(() => {
      if (t.isConnected) lookup().catch(fail);
    }, 155);
  }
  if (t.matches("textarea")) {
    order.notes = t.value;
    save();
  }
  if (t.matches(".qty,select")) update(t);
};
app.onchange = (e) => {
  if (e.target.matches(".qty"))
    e.target.value = Math.max(
      1,
      Math.min(999999, Math.floor(+e.target.value) || 1),
    );
};
function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function library(src, key) {
  if (window[key]) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "/vendor/" + src + ".min.js";
    s.onload = ok;
    s.onerror = () => no(Error("טעינת רכיב נכשלה"));
    document.head.append(s);
  });
}
async function pdf(d, print = false) {
  const data = JSON.parse(d.data);
  let blob;
  if (d.ready) {
    blob = await api(
      "pdf?num=" + d.num + "&agent=" + encodeURIComponent(d.agent),
    );
    if (print) {
      await library("pdf-lib", "PDFLib");
      const archive = await PDFLib.PDFDocument.load(await blob.arrayBuffer()),
        copy = await PDFLib.PDFDocument.create();
      const pages = await copy.copyPages(
        archive,
        archive.getPageIndices().slice(archive.getPageCount() / 2),
      );
      pages.forEach((page) => copy.addPage(page));
      blob = new Blob([await copy.save()], { type: "application/pdf" });
    }
  } else {
    await library("pdf-lib", "PDFLib");
    const bytes = await documentFile(data, num(d.num), d.day, print);
    blob = new Blob([bytes], { type: "application/pdf" });
    if (!print) {
      const id = crypto.randomUUID(),
        size = 450000;
      for (let j = 0; j < bytes.length; j += size)
        await api(
          "chunk?id=" + id + "&part=" + j / size,
          bytes.slice(j, j + size),
        );
      d.ready = await api("finish", {
        id,
        num: d.num,
        agent: d.agent,
        count: Math.ceil(bytes.length / size),
      });
      if (!d.ready) throw Error("הקובץ לא נשמר, נסו שוב");
    }
  }
  if (print) {
    const frame = document.createElement("iframe");
    frame.style.cssText =
      "position:fixed;width:1px;height:1px;bottom:0;border:none";
    frame.src = URL.createObjectURL(blob);
    frame.onload = () => {
      try {
        frame.contentWindow.print();
      } catch {
        window.open(frame.src);
      }
    };
    document.body.append(frame);
    return;
  }
  download(
    blob,
    data.customer.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "") +
      " - תעודת משלוח " +
      num(d.num) +
      ".pdf",
  );
}
async function send() {
  if (!order.items.length) return toast("יש להוסיף מוצר להזמנה");
  const current = order;
  localStorage["roy:" + current.id] = JSON.stringify(current);
  app.inert = true;
  $("#nav").inert = true;
  $(".brand").disabled = true;
  try {
    await pending;
    localStorage["roy:" + current.id] = JSON.stringify(current);
    const d = await api("send", current);
    localStorage.removeItem("roy:" + current.id);
    order = null;
    docs = [d];
    page(
      "done",
      heading("ההזמנה נשלחה", "customers") +
        `<section class="panel"><h2>תעודת משלוח ${num(d.num)}</h2><p id="state">ההזמנה נשמרה. מכינים קובץ PDF…</p><div class="row spaced">${btn("pdf", "הורדת PDF", "primary", 0)}${btn("print", "הדפסת העתק", "", 0)}${btn("customers", "הזמנה חדשה")}</div></section>`,
    );
    try {
      await pdf(d);
      $("#state").textContent = "הקובץ נשמר בהיסטוריה וכולל מקור והעתק.";
    } catch (e) {
      $("#state").textContent =
        "ההזמנה נשמרה. לחצו על הורדת PDF לניסיון נוסף באותו מספר.";
      throw e;
    }
  } finally {
    app.inert = false;
    $("#nav").inert = false;
    $(".brand").disabled = false;
  }
}
async function admin() {
  info = await api("info");
  page(
    "admin",
    heading("ניהול מרכזי", agent ? "customers" : "home") +
      `<section class="panel"><h2>תעודה אחרונה · ${num(info.last)}</h2><div class="row spaced">${btn("history", "היסטוריית הזמנות", "primary")}${btn("clients", "לקוחות")}${btn("catalog", "קטלוג מוצרים")}</div></section><section class="panel"><h2>גיבוי ושחזור</h2><div class="row spaced">${btn("backup", "הורדת גיבוי מלא")}<label>שחזור רשומות חסרות בלבד<input type="file" accept=".json" id="restore"></label>${btn("restore", "שחזור")}</div></section>`,
  );
}
function clients() {
  page(
    "clients",
    heading("לקוחות", "admin") +
      btn("new", "＋ לקוח חדש", "primary spaced") +
      '<section class="panel">' +
      search("שם, מספר לקוח או טלפון") +
      "</section>",
  );
  return lookup();
}
function catalog() {
  page(
    "catalog",
    heading("קטלוג מוצרים", "admin") +
      `<section class="panel"><h2>ייבוא ועדכון קטלוג</h2><p class="muted">Excel או CSV עם שורת כותרות. חובה לכלול שם מוצר ומק״ט. מוצרים קיימים יעודכנו לפי מק״ט.</p><div class="row spaced"><input type="file" id="file" accept=".xls,.xlsx,.csv">${btn("import", "ייבוא", "primary")}${info.test ? btn("demo", "טעינת מוצרי ניסיון") : ""}</div><p id="progress"></p></section><section class="panel">${search("שם, מק״ט או ברקוד")}</section>`,
  );
  return lookup();
}
async function importFile(demo) {
  let rows;
  if (demo)
    rows = ["מגש צלעות שחור", "כפפות ניטריל", "כוסות פלסטיק"].map(
      (name, i) => ({
        name: "ניסיון · " + name,
        sku: ["9030AB", "100090", "3840AB"][i],
      }),
    );
  else {
    const f = $("#file").files[0];
    if (!f) return toast("בחרו קובץ");
    await library("xlsx.full", "XLSX");
    const buf = await f.arrayBuffer(),
      csv = /\.csv$/i.test(f.name);
    let input = buf;
    if (csv) {
      input = new TextDecoder().decode(buf);
      if (input.includes("�"))
        input = new TextDecoder("windows-1255").decode(buf);
    }
    const book = XLSX.read(input, {
      type: csv ? "string" : "array",
      raw: true,
      cellText: true,
      sheetRows: 0,
    });
    const [head, ...data] = XLSX.utils.sheet_to_json(
      book.Sheets[book.SheetNames[0]],
      { header: 1, raw: false, defval: "", blankrows: false },
    );
    const keys = {
      name: [
        "שםהמוצר",
        "שםמוצר",
        "תיאורהמוצר",
        "תיאורמוצר",
        "שםפריט",
        "תיאורפריט",
        "שם",
        "name",
      ],
      sku: ["מקט", "קודפריט", "מספרפריט", "sku"],
      barcode: ["ברקוד", "barcode"],
      category: ["קטגוריה", "קבוצה", "category"],
      unit: ["יחידה", "יחידתמידה", "יחמידה", "unit"],
      pack: ["יחידותבקרטון", "כמותיחידותבקרטון", "pack"],
    };
    const cols = Object.entries(keys).map(([k, names]) => [
      k,
      head.findIndex((h) =>
        names.includes(
          String(h)
            .toLowerCase()
            .replace(/[^א-תa-z]/g, ""),
        ),
      ),
    ]);
    rows = data.map((r) =>
      Object.fromEntries(cols.map(([k, j]) => [k, String(r[j] ?? "")])),
    );
  }
  const seen = new Set();
  if (!rows.length) throw Error("הקובץ ריק");
  rows.forEach((p, i) => {
    if (!p.name.trim() || !p.sku.trim() || seen.has(p.sku))
      throw Error("שם או מק״ט חסר, או מק״ט כפול בשורה " + (i + 2));
    seen.add(p.sku);
  });
  for (let i = 0; i < rows.length; i += 75) {
    await api("import", rows.slice(i, i + 75));
    $("#progress").textContent =
      "נשמרו " + Math.min(rows.length, i + 75) + " מתוך " + rows.length;
  }
  await lookup();
}
let fromAdmin;
function history() {
  fromAdmin = screen === "admin";
  filters = {};
  page(
    "history",
    heading("היסטוריית הזמנות", fromAdmin ? "admin" : "customers") +
      `<section class="panel"><form class="row"><input name="q" placeholder="שם לקוח או מספר תעודה"><input type="date" name="day">${fromAdmin ? `<select name="agent"><option value="">כל הסוכנים</option>${opts(agents)}</select>` : ""}<select name="entered"><option value="">כל התעודות</option><option value="0">טרם הוזנו</option><option value="1">הוזנו לריווחית</option></select><button class="dark">חיפוש</button></form><div class="row spaced">${btn("xlsx", "ייצוא Excel")}${btn("csv", "ייצוא CSV")}</div><div id="docs"></div></section>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    filters = Object.fromEntries(new FormData(e.target));
    loadDocs().catch(fail);
  };
  return loadDocs();
}
const getDocs = (offset) =>
  api(
    "orders?" +
      new URLSearchParams({
        ...filters,
        agent: fromAdmin ? filters.agent || "" : agent,
        offset,
      }),
  );
const when = (d) =>
  new Date(d.created).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
async function loadDocs(more = false) {
  const id = ++searchId,
    rows = await getDocs(more ? docs.length : 0);
  if (id !== searchId) return;
  docs = more ? docs.concat(rows) : rows;
  $("#docs").innerHTML =
    docs
      .map((d, i) => {
        const a = JSON.parse(d.data);
        return `<div class="item"><div class="row"><div class="title"><b>${num(d.num)} · ${esc(a.customer.name)} ${a.test ? "(ניסיון)" : ""}</b><p class="muted">${when(d)} · ${esc(d.agent)} · ${d.canceled ? "בוטלה" : d.entered ? "הוזנה לריווחית" : "טרם הוזנה"}</p></div>${btn("pdf", "PDF", "", i)}${btn("print", "הדפסת העתק", "", i)}</div><details><summary>פרטי התעודה</summary>${customerInfo(a.customer)}${a.items.map((p) => '<div class="item">' + productInfo(p) + esc(p.qty) + " " + esc(p.unit) + "</div>").join("")}<p>${esc(a.notes)}</p><div class="summary">${total(a.items)}</div>${info.admin && !d.canceled ? btn("entered", d.entered ? "ביטול סימון הזנה" : "סימון כהוזנה לריווחית", "", i) + btn("canceled", "ביטול תעודה", "danger", i) : ""}</details></div>`;
      })
      .join("") + (rows.length === 50 ? btn("next", "עוד תעודות") : "") ||
    "לא נמצאו תעודות";
}
async function exportFile(type) {
  await library("xlsx.full", "XLSX");
  const rows = [
    [
      "מספר תעודה",
      "תאריך",
      "סוכן",
      "לקוח",
      "מספר לקוח",
      "כתובת",
      "טלפון",
      "מוצר",
      "מק״ט",
      "כמות",
      "יחידת מידה",
      "הערות",
      "הוזנה",
      "בוטלה",
      "ניסיון",
    ],
  ];
  for (let n = 0; ; n += 50) {
    const batch = await getDocs(n);
    for (const d of batch) {
      const a = JSON.parse(d.data),
        c = a.customer;
      for (const p of a.items)
        rows.push([
          num(d.num),
          when(d),
          d.agent,
          c.name,
          c.code,
          c.address,
          c.phone,
          p.name,
          p.sku,
          p.qty,
          p.unit,
          a.notes,
          d.entered,
          d.canceled,
          +a.test,
        ]);
    }
    if (batch.length < 50) break;
  }
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.aoa_to_sheet(
      type === "csv"
        ? rows.map((r) =>
            r.map((x) =>
              typeof x === "string" && /^[=+@\-\t\r]/.test(x) ? "'" + x : x,
            ),
          )
        : rows,
    ),
    "תעודות",
  );
  XLSX.writeFile(book, "תעודות." + type);
}
async function backup(restore) {
  const f = $("#restore").files[0];
  if (
    restore &&
    (!f ||
      !confirm("להוסיף רשומות חסרות מגיבוי מהימן? מומלץ לשחזר למסד ריק בלבד."))
  )
    return;
  const data = restore
    ? JSON.parse(await f.text())
    : { version: 1, test: info.test };
  if (data.version !== 1 || data.test !== info.test)
    throw Error("גיבוי לא מתאים");
  for (const table of [
    "customers",
    "products",
    "chunks",
    "orders",
    "audit",
    "drafts",
  ]) {
    const size = table === "chunks" ? 1 : 50;
    if (restore) {
      for (let i = 0; i < data[table].length; i += size)
        await api("restore", { table, rows: data[table].slice(i, i + size) });
    } else {
      data[table] = [];
      for (;;) {
        const rows = await api(
          "backup?table=" + table + "&offset=" + data[table].length,
        );
        data[table].push(...rows);
        if (rows.length < size) break;
      }
    }
  }
  if (!restore)
    download(new Blob([JSON.stringify(data)]), "roy-" + Date.now() + ".json");
  else {
    toast("השחזור הסתיים");
    await admin();
  }
}
document.onclick = async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const a = el.dataset.act,
    i = +el.dataset.i;
  el.disabled = true;
  try {
    const actions = {
      home,
      agent: () => {
        agent = agents[i];
        return customers();
      },
      customers,
      change: () => customers(true),
      edit,
      admin,
      clients,
      catalog,
      history,
      send,
      more: () => lookup(true),
      next: () => loadDocs(true),
      new: () => form(),
      product: () => form(list[i], true),
      customer: () => form(list[i]),
      choose: () => choose(list[i]),
      resume: () => {
        order = drafts[i];
        edit();
      },
      return: () =>
        backTo === "clients"
          ? clients()
          : backTo === "catalog"
            ? catalog()
            : customers(backTo === "change"),
      import: () => importFile(false),
      demo: () => importFile(true),
      backup: () => backup(false),
      restore: () => backup(true),
    };
    if (actions[a]) return await actions[a]();
    if (["xlsx", "csv"].includes(a)) return await exportFile(a);
    if (["print", "pdf"].includes(a)) return await pdf(docs[i], a === "print");
    if (["entered", "canceled"].includes(a)) {
      if (a === "canceled" && !confirm("לבטל את התעודה לצמיתות?")) return;
      await api("status", { num: docs[i].num, key: a, value: !docs[i][a] });
      return await loadDocs();
    }
    const row = el.closest("[data-index]"),
      input = row.querySelector("input"),
      arr = order.items;
    if (a === "plus" || a === "minus") {
      input.value = Math.max(
        1,
        Math.min(999999, Math.floor(+input.value) + (a === "plus" ? 1 : -1)),
      );
      return update(input);
    }
    if (a === "add") {
      if (!input.reportValidity() || !+input.value) return;
      const { sku, name } = list[i];
      arr.push({
        sku,
        name,
        qty: +input.value,
        unit: row.querySelector("select").value,
      });
      $("#search").value = "";
      $("#results").innerHTML = "";
      $("#search").focus();
    }
    if (a === "remove") arr.splice(i, 1);
    if (a === "up" && i) arr.splice(i - 1, 0, ...arr.splice(i, 1));
    if (a === "down" && i < arr.length - 1)
      arr.splice(i + 1, 0, ...arr.splice(i, 1));
    items();
    save();
  } catch (err) {
    fail(err);
  } finally {
    el.disabled = false;
  }
};
function connection() {
  const x = $("#online");
  x.className = navigator.onLine ? "" : "off";
  x.textContent = navigator.onLine ? "מחובר למערכת" : "אין חיבור לרשת";
}
window.ononline = window.onoffline = connection;
try {
  info = await api("info");
  connection();
  $("#trial").textContent = info.direct
    ? "ניסיון פומבי · אין להזין מידע אמיתי"
    : info.test
      ? "סביבת ניסיון"
      : "רועי שיווק אריזות בע״מ";
  home();
} catch {
  app.textContent = "אין גישה למערכת. בדקו את החיבור וההרשאות.";
}
