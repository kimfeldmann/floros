const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const baseline = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "p01-baseline-sha256.json"), "utf8")
);

test("P01 baseline: production files are byte-identical to the recorded baseline", () => {
  for (const [file, expected] of Object.entries(baseline.files)) {
    const actual = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, file))).digest("hex");
    assert.equal(
      actual,
      expected,
      `${file} changed since the P01 baseline; update test/fixtures/p01-baseline-sha256.json only as an explicit, reviewed decision`
    );
  }
});
