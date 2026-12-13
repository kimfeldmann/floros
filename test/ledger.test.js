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

// T08 (P01-01): the ledger is curator-editable, so the mandatory checks guard it
// by the DATA CONTRACT, not by a byte hash. Proven on isolated copies — the real
// entries.geojson is never touched here: a valid content edit must pass the
// checker, a contract-invalid edit must be rejected.
test("T08: valid ledger edit passes the contract checker, invalid edit is rejected (isolated copies)", () => {
  const os = require("node:os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "floros-t08-"));
  try {
    const src = JSON.parse(fs.readFileSync(path.join(root, "entries.geojson"), "utf8"));

    // valid: add one well-formed feature (new unique id, known category, real geometry)
    const valid = JSON.parse(JSON.stringify(src));
    valid.features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [24.76, 59.44] },
      properties: { id: 9001, category: "green", status: 0, date: "2026-12-13", title: "T08 valid edit", desc: "contract-valid", tags: ["Shade"] }
    });
    const validFile = path.join(tmp, "valid.geojson");
    fs.writeFileSync(validFile, JSON.stringify(valid));
    const okOut = execFileSync(process.execPath, [path.join(root, "validate-entries.js"), validFile], { encoding: "utf8" });
    assert.match(okOut, /RESULT: PASS/, "a valid content edit must pass the data contract");

    // invalid: same shape but a category outside the contract
    const invalid = JSON.parse(JSON.stringify(src));
    invalid.features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [24.76, 59.44] },
      properties: { id: 9002, category: "not-a-category", status: 0, date: "2026-12-13", title: "T08 invalid edit", desc: "contract-invalid" }
    });
    const invalidFile = path.join(tmp, "invalid.geojson");
    fs.writeFileSync(invalidFile, JSON.stringify(invalid));
    let failed = false;
    try {
      execFileSync(process.execPath, [path.join(root, "validate-entries.js"), invalidFile], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    } catch (err) {
      failed = true;
      assert.match(String(err.stdout || ""), /RESULT: FAIL/, "checker output must say FAIL");
    }
    assert.ok(failed, "a contract-invalid edit must be rejected (non-zero exit)");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
