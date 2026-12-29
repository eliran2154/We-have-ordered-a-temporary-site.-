// Coordinates follow the printed form at a 915 px reference width.
export async function documentFile(data, number, day, copyOnly) {
  const [logo, badge] = await Promise.all(
    ["logo", "badge"].map(async (name) => {
      const img = new Image();
      img.src = "/form-" + name + ".svg";
      await img.decode();
      return img;
    }),
  );
  await Promise.all(
    [400, 700, 800].map((w) => document.fonts.load(w + " 17px H", "שלום")),
  );
  const { customer: c, items, notes, test, bank } = data;
  const pdf = await PDFLib.PDFDocument.create();
  const canvas = document.createElement("canvas");
  canvas.width = 1830;
  canvas.height = 2588;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const ink = "#171615",
    orange = "#b65226";
  function font(size, bold) {
    ctx.font = (bold ? 800 : 400) + " " + size + "px H, Arial";
    ctx.direction = "rtl";
    ctx.textBaseline = "middle";
  }
  function text(
    s,
    x,
    y,
    size = 17,
    bold = false,
    align = "right",
    color = ink,
  ) {
    font(size, bold);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(s), x, y);
  }
  function line(x, y, x2, y2, width = 1.2, color = ink) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function wrap(value, width, size = 17) {
    font(size, false);
    const lines = [];
    for (const part of String(value ?? "").split("\n")) {
      let current = "";
      for (const ch of part) {
        if (ctx.measureText(current + ch).width > width) {
          lines.push(current);
          current = "";
        }
        current += ch;
      }
      lines.push(current);
    }
    return lines;
  }
  function field(label, left, right, start, y, lines = [""]) {
    text(label, right, y);
    lines.forEach((value, i) => {
      const base = y + i * 23;
      text(value, start - 5, base - 1);
      line(left, base + 10, start, base + 10, 1.5);
    });
  }
  const header = [
    [
      ["מספר תעודה:", 532, 835, 721, number],
      ["תאריך:", 151, 405, 344, day.split("-").reverse().join(".")],
    ],
    [
      ["שם הלקוח:", 432, 835, 741, c.name],
      ["מספר לקוח:", 112, 405, 294, c.code],
    ],
    [["כתובת אספקה:", 94, 835, 706, c.address]],
    [
      ["טלפון:", 527, 835, 774, c.phone],
      ["סוכן / נהג:", 112, 405, 319, ""],
    ],
  ];
  let top = 272;
  const fields = [];
  for (const pair of header) {
    let height = 1;
    for (const [label, left, right, start, value] of pair) {
      const lines = wrap(value, start - left - 10);
      height = Math.max(height, lines.length);
      fields.push([label, left, right, start, top, lines]);
    }
    top += 37 + (height - 1) * 23;
  }
  top -= 3;
  // Split unusually long customer fields over continuation pages.
  const headerPages = [];
  if (top > 858) {
    for (const [label, left, right, start, y, lines] of fields) {
      lines.forEach((value, index) => {
        const position = y + index * 23 - 272;
        const part = Math.floor(position / 575);
        (headerPages[part] ??= []).push([
          index ? "" : label,
          left,
          right,
          start,
          272 + (position % 575),
          [value],
        ]);
      });
    }
    top = 268;
  }
  const edges = [838, 777, 305, 178, 74];
  const rowHeight = 34;
  const bottom = 928;
  const pages = headerPages.map((section) => ({ section }));
  let current;
  function nextPage() {
    const start = pages.length && top > 520 ? 268 : top;
    current = {
      start,
      used: 0,
      rows: [],
      remarks: [],
      compact: headerPages.length > 0 || start !== top,
    };
    pages.push(current);
  }
  nextPage();
  function addRow(cells, slots) {
    current.rows.push({ cells, slots });
    current.used += slots;
  }
  function capacity() {
    return Math.max(
      0,
      Math.min(14, Math.floor((bottom - current.start) / rowHeight) - 1),
    );
  }
  for (const [i, p] of items.entries()) {
    const cells = [
      [i + 1],
      wrap(p.name, 450),
      wrap(p.sku, 116),
      wrap(p.qty + " " + p.unit, 96),
    ];
    const n = Math.max(...cells.map((a) => a.length));
    const slots = Math.ceil((n * 21 + 7) / rowHeight);
    if (current.used + slots > capacity()) nextPage();
    // A very long description or SKU can continue over several sheets.
    for (let offset = 0; offset < n;) {
      const available = capacity() - current.used;
      const take = Math.min(
        n - offset,
        Math.floor((available * rowHeight - 7) / 21),
      );
      if (take <= 0) {
        nextPage();
        continue;
      }
      addRow(
        cells.map((a) => a.slice(offset, offset + take)),
        Math.ceil((take * 21 + 7) / rowHeight),
      );
      offset += take;
      if (offset < n) nextPage();
    }
  }
  const totals = ["קרטון", "בודד"].map((unit) =>
    items.reduce((sum, p) => sum + (p.unit === unit ? p.qty : 0), 0),
  );
  const remarks = wrap(notes, 336);
  current.remarks = remarks.slice(0, 1);
  for (let j = 1; j < remarks.length; j += 18) {
    nextPage();
    current.notesOnly = true;
    current.remarks = remarks.slice(j, j + 18);
  }
  function drawTable(page) {
    let y = page.start;
    let rows = page.rows.slice();
    const last = pages.findLast((p) => !p.notesOnly);
    if (page === last) {
      for (
        let j = page.used;
        j < Math.min(14, Math.floor((bottom - y) / rowHeight) - 1);
        j++
      )
        rows.push({
          cells: [[items.length + j - page.used + 1], [], [], []],
          slots: 1,
        });
    }
    rows.unshift({
      cells: [["מס׳"], ["תיאור המוצר"], ["מק״ט"], ["כמות"]],
      slots: 1,
    });
    line(74, y, 838, y, 1);
    for (const [r, { cells, slots }] of rows.entries()) {
      const height = rowHeight * slots;
      cells.forEach((a, k) =>
        a.forEach((s, j) => {
          const x = (edges[k] + edges[k + 1]) / 2;
          text(
            s,
            x,
            y + height / 2 + 1 + (j - (a.length - 1) / 2) * 21,
            17,
            r === 0,
            "center",
          );
        }),
      );
      y += height;
      line(74, y, 838, y, 1);
    }
    edges.forEach((x) => line(x, page.start, x, y, 1));
    return y;
  }
  function footer() {
    text("מסמך זה אינו חשבונית מס או קבלה.", 458, 1091, 15, true, "center");
    text(
      "העברה בנקאית: " + (bank || "_______________________________"),
      872,
      1159,
      20,
      true,
      "right",
      orange,
    );
    text(
      "הסחורה נשארת בבעלות רועי שיווק אריזות בע״מ עד לפירעון המלא של החשבונית",
      872,
      1186,
      16,
      true,
    );
    line(44, 1206, 872, 1206, 2, orange);
    text("כתובתנו: רחוב החרושת 3 נשר", 872, 1230, 19, true);
    text(
      "|   טלפון: ‎04-6971611‎   |   פקס: ‎04-6893589‎",
      566,
      1230,
      19,
      true,
    );
    text("הורידו את אפליקציית רועי שיווק", 872, 1257, 15, true);
    text("Google Play    |    App Store", 628, 1257, 14, true);
    text(
      "email: royarizot@gmail.com  |  www.royshivok.com",
      44,
      1257,
      15,
      true,
      "left",
    );
  }
  for (const kind of copyOnly ? ["העתק"] : ["מקור", "העתק"]) {
    for (const [i, page] of pages.entries()) {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 915, 1294);
      ctx.drawImage(logo, 410, 30, 466, 150);
      ctx.drawImage(badge, 24, 36, 112, 112);
      text("ח.פ. 516722964", 148, 168, 17, true);
      text("תעודת משלוח ידנית", 456, 223, 30, true, "center");
      text(kind, 248, 102, 20, true, "center");
      if (test) text("מסמך ניסיון", 248, 132, 17, true, "center", orange);
      if (pages.length > 1)
        text(
          "עמוד " + (i + 1) + " מתוך " + pages.length,
          248,
          162,
          15,
          false,
          "center",
        );
      if (page.section) page.section.forEach((args) => field(...args));
      else if (page.compact) text("מספר תעודה: " + number, 838, 247);
      else fields.forEach((args) => field(...args));
      if (!page.section) {
        const y = page.notesOnly ? page.start : drawTable(page);
        if (page.notesOnly) {
          text("המשך הערות", 838, y, 18, true);
          page.remarks.forEach((s, j) => text(s, 838, y + 28 + 21 * j));
        } else if (page.remarks.length) {
          field("סה״כ קרטונים:", 581, 844, 717, y + 23, [totals[0]]);
          field("הערות:", 90, 508, 444, y + 23, page.remarks);
        }
        if (i === pages.length - 1) {
          const base = page.notesOnly
            ? y + page.remarks.length * 21 + 60
            : y + 62;
          if (page.notesOnly)
            field("סה״כ קרטונים:", 581, 844, 717, base - 39, [totals[0]]);
          field("שם המקבל:", 537, 844, 724, base);
          field("חתימת המקבל:", 106, 451, 314, base);
          field("חתימת הנהג:", 533, 844, 718, base + 38);
          field("תאריך:", 106, 451, 314, base + 38);
          field("סה״כ בודדים:", 581, 844, 717, base + 74, [totals[1]]);
        }
      }
      footer();
      const image = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.94));
      const sheet = pdf.addPage([595.28, 841.89]);
      sheet.drawImage(image, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
  }
  return pdf.save();
}
