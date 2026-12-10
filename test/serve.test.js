const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createStaticServer } = require("../tools/serve");

const root = path.resolve(__dirname, "..");

async function withServer(fn) {
  const server = createStaticServer(root);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

test("local server serves index.html and entries.geojson", async () => {
  await withServer(async (base) => {
    const html = await fetch(`${base}/index.html`);
    assert.equal(html.status, 200);
    assert.match(html.headers.get("content-type"), /text\/html/);
    const ledger = await fetch(`${base}/entries.geojson`);
    assert.equal(ledger.status, 200);
    assert.match(ledger.headers.get("content-type"), /geo\+json|json/);
    assert.equal((await ledger.json()).type, "FeatureCollection");
  });
});

test("local server returns 404 for missing files and 403 for path traversal", async () => {
  await withServer(async (base) => {
    const missing = await fetch(`${base}/does-not-exist.txt`);
    assert.equal(missing.status, 404);
    const traversal = await fetch(`${base}/..%2f..%2fetc%2fpasswd`);
    assert.ok([403, 404].includes(traversal.status));
  });
});
