const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("validate-entries.js reports PASS on entries.geojson", () => {
  const out = execFileSync(process.execPath, ["validate-entries.js", "entries.geojson"], {
    cwd: root,
    encoding: "utf8"
  });
  assert.match(out, /RESULT: PASS/);
});

test("entries.geojson is a FeatureCollection with unique ids and typed geometry", () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, "entries.geojson"), "utf8"));
  assert.equal(data.type, "FeatureCollection");
  assert.ok(Array.isArray(data.features) && data.features.length > 0, "no features");
  const ids = new Set();
  for (const feature of data.features) {
    assert.equal(feature.type, "Feature");
    assert.ok(feature.geometry && typeof feature.geometry.type === "string", "missing geometry type");
    assert.ok(Array.isArray(feature.geometry.coordinates), "missing coordinates");
    assert.ok(feature.properties && !ids.has(feature.properties.id), `duplicate id ${feature.properties && feature.properties.id}`);
    ids.add(feature.properties.id);
    assert.match(String(feature.properties.category), /^[a-z]+$/, `bad category ${feature.properties.category}`);
  }
});
