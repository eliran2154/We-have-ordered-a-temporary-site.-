import assert from "node:assert/strict";
const src = "http://localhost:8787/api/",
  dest = "http://localhost:8790/api/";
async function request(url, body) {
  const r = await fetch(
    url,
    body
      ? {
          method: "POST",
          headers: { "x-roy": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  assert(r.ok, await r.clone().text());
  return r.json();
}
for (const host of [src, dest]) {
  const info = await request(host + "info");
  assert(info.local && info.test);
}
assert.equal((await request(dest + "info")).last, 0);
for (const table of [
  "customers",
  "products",
  "chunks",
  "orders",
  "audit",
  "drafts",
]) {
  let offset = 0;
  for (;;) {
    const rows = await request(
      src + "backup?table=" + table + "&offset=" + offset,
    );
    if (!rows.length) break;
    await request(dest + "restore", { table, rows });
    offset += rows.length;
  }
  console.log(table, offset);
}
const orders = await request(src + "orders");
assert.deepEqual(orders, await request(dest + "orders"));
const n = orders.find((d) => d.ready).num;
const blobs = await Promise.all(
  [src, dest].map(async (host) =>
    Buffer.from(await (await fetch(host + "pdf?num=" + n)).arrayBuffer()),
  ),
);
assert(blobs[0].length && blobs[0].equals(blobs[1]));
console.log("Archive restored");
