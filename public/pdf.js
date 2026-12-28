export async function documentFile(data, number, day, copyOnly) {
  const logo = new Image();
  logo.src = "/logo.svg";
  await logo.decode();
  await Promise.all(
    [400, 700, 800].map((w) => document.fonts.load(w + " 16px H", "שלום")),
  );
  const { customer: c, items, notes, contact, test } = data;
  const pdf = await PDFLib.PDFDocument.create();
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = 1588;
  canvas.height = 2246;
  ctx.scale(2, 2);
  function font(size = 15, bold = false) {
    ctx.font = (bold ? 700 : 400) + " " + size + "px H, Arial";
    ctx.direction = "rtl";
    ctx.textBaseline = "middle";
  }
  function text(
    s,
    x,
    y,
    size = 15,
    b = false,
    align = "right",
    color = "#171717",
  ) {
    font(size, b);
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(String(s), x, y);
  }
  function rect(x, y, w, h, color = "#dedede") {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function wrap(s, w, size = 15, b = false) {
    font(size, b);
    const lines = [];
    for (const p of s.split("\n")) {
      let line = "";
      for (const ch of p) {
        if (ctx.measureText(line + ch).width > w) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
      lines.push(line);
    }
    return lines;
  }
  const rows = items.map((p, i) => [
    [i + 1],
    wrap(p.name, 345),
    wrap(p.sku, 160),
    [p.qty + " " + p.unit],
  ]);
  const header = [
    ...wrap(c.name + (c.code ? " · מס׳ לקוח " + c.code : ""), 700, 17, true),
    ...wrap("כתובת אספקה: " + c.address + "   |   טלפון: " + c.phone, 700),
  ];
  const pages = [];
  let y, ops, count;
  function page() {
    count = 0;
    ops = [];
    pages.push(ops);
    y = 126;
    for (const [i, s] of header.entries()) {
      const top = y;
      ops.push(() => text(s, 751, top, i ? 15 : 17, !i));
      y += 21;
    }
    y += 5;
  }
  const edges = [754, 702, 338, 158, 40];
  function row(cells, head = false) {
    const height = Math.max(...cells.map((a) => a.length)) * 19 + 9;
    if (!head && (count === 24 || y + height > 1048)) {
      page();
      tableHeader();
    }
    if (!head) count++;
    const top = y;
    ops.push(() => {
      if (head) rect(40, top, 714, height, "#eee");
      cells.forEach((lines, i) =>
        lines.forEach((s, j) =>
          text(
            s,
            i === 1 ? 692 : (edges[i] + edges[i + 1]) / 2,
            top + 15 + j * 19,
            15,
            head,
            i === 1 ? "right" : "center",
          ),
        ),
      );
      edges.forEach((x) => rect(x, top, 1, height));
      rect(40, top + height - 1, 714, 1);
    });
    y += height;
  }
  function tableHeader() {
    row([["מס׳"], ["תיאור המוצר"], ["מק״ט"], ["כמות"]], true);
  }
  page();
  tableHeader();
  rows.forEach((r) => row(r));
  const counts = ["קרטון", "בודד"].map((u) =>
    items.reduce((n, p) => (p.unit === u ? n + p.qty : n), 0),
  );
  const remarks = notes ? wrap("הערות: " + notes, 700) : [];
  if (y + 95 + remarks.length * 19 > 1050) page();
  const top = y;
  ops.push(() =>
    text(
      "סה״כ קרטונים: " + counts[0] + "      |      סה״כ בודדים: " + counts[1],
      750,
      top + 21,
      16,
      true,
    ),
  );
  y += 46;
  for (const s of remarks) {
    if (y > 1020) page();
    const pos = y;
    ops.push(() => text(s, 750, pos));
    y += 19;
  }
  if (y + 48 > 1050) page();
  const end = y + 24;
  ops.push(() => {
    text("שם המקבל: ______________", 750, end);
    text("חתימה: ______________", 486, end);
    text("תאריך: ______________", 234, end);
  });
  for (const kind of copyOnly ? ["העתק"] : ["מקור", "העתק"]) {
    for (const [i, draw] of pages.entries()) {
      rect(0, 0, 794, 1123, "white");
      ctx.drawImage(logo, 699, 28, 54, 58);
      text("רועי שיווק אריזות בע״מ", 685, 45, 21, true);
      text(contact || "", 685, 75, 13);
      text("תעודת משלוח ידנית", 40, 44, 24, true, "left");
      text(
        "מס׳ " + number + "  |  " + day.split("-").reverse().join("."),
        40,
        78,
        16,
        true,
        "left",
      );
      text(kind, 375, 47, 20, true, "center");
      if (test) text("מסמך ניסיון", 375, 78, 16, true, "center", "#ca3800");
      rect(40, 101, 714, 3, "#ff7519");
      draw.forEach((fn) => fn());
      rect(40, 1056, 714, 1);
      text("מסמך זה אינו חשבונית מס או קבלה.", 397, 1074, 14, true, "center");
      text("רועי שיווק אריזות בע״מ " + contact, 754, 1096, 13);
      text(
        "עמוד " + (i + 1) + " מתוך " + pages.length,
        40,
        1096,
        13,
        false,
        "left",
      );
      const image = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.91));
      const sheet = pdf.addPage([595.28, 841.89]);
      sheet.drawImage(image, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
  }
  return pdf.save();
}
