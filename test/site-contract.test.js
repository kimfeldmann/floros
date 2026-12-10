const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

test("index.html loads only local assets (no external scripts or stylesheets)", () => {
  const scriptSrcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  const linkHrefs = [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].map((m) => m[1]);
  for (const url of [...scriptSrcs, ...linkHrefs]) {
    assert.ok(!/^https?:\/\//.test(url), `external asset reference: ${url}`);
  }
  assert.ok(scriptSrcs.includes("leaflet.js"), "vendored leaflet.js missing");
  assert.ok(linkHrefs.includes("leaflet.css"), "vendored leaflet.css missing");
});

test("index.html fetches the ledger through a relative path", () => {
  assert.match(html, /fetch\("entries\.geojson"\)/);
});

test("index.html provides the map container", () => {
  assert.match(html, /<div id="map"/);
});
