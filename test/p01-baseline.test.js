const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const baseline = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "p01-baseline-sha256.json"), "utf8")
);

// Files that must never change byte-wise: the vendored map assets. The
// byte-equality guard stays mandatory for these (P01-01 keeps vendored
// control). entries.geojson is NOT in this list: the curator edits it by
// design, so it is guarded by the data contract (validate-entries.js, see
// ledger.test.js) instead of by a hash — its HISTORICAL hash stays recorded in
// the fixture below as permanent evidence of the original state.
const IMMUTABLE = ["leaflet.js", "leaflet.css"];
// Mutable application code. The P01 baseline keeps its HISTORICAL hash as a
// permanent record (P01-01), but it is no longer part of the mandatory guard:
// app changes must not require rewriting the baseline.
const MUTABLE = ["index.html"];
// Hash of index.html at the original P01 baseline (zhenya-work @ 6d7f210).
const HISTORICAL_INDEX_SHA256 =
  "f19f7e1c6715ac8c9433c6356874f5942d0f9bc9e4da11cfa80a6e79eaa75637";

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, file))).digest("hex");
}

test("P01 baseline: the historical snapshot itself is preserved", () => {
  assert.equal(
    baseline.recordedAt.includes("6d7f21029e0b836b9719a63afcc0cd948e106d58"),
    true,
    "fixture must stay recorded at the original P01 baseline commit, not rewritten per change"
  );
  assert.equal(baseline.files["index.html"], HISTORICAL_INDEX_SHA256,
    "historical index.html hash in the fixture was overwritten; restore it from the original commit");
  assert.equal(baseline.files["entries.geojson"],
    "6dd2ae3e3bf900d7a85289707adf699356fd65d9013d9ffba623190296cd3492",
    "historical entries.geojson hash must stay recorded as evidence of the original ledger state");
});

test("P01 baseline: immutable production files are byte-identical to the recorded baseline", () => {
  for (const file of IMMUTABLE) {
    assert.ok(baseline.files[file], `fixture is missing ${file}`);
    assert.equal(sha256(file), baseline.files[file], `${file} changed since the P01 baseline`);
  }
});

test("P01 baseline: mutable app code is tracked but not guarded", () => {
  for (const file of MUTABLE) {
    assert.ok(fs.existsSync(path.join(root, file)), `${file} is missing`);
    // informational only: current hash vs historical record, never a failure
    const current = sha256(file);
    const historical = baseline.files[file];
    if (current !== historical) {
      console.log(`info: ${file} differs from the historical P01 baseline (expected for app changes); historical hash stays recorded`);
    }
  }
});
