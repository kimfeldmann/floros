const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("all inline <script> blocks in index.html parse as valid JavaScript", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(blocks.length > 0, "no inline script found");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "floros-inline-"));
  blocks.forEach((block, i) => {
    const file = path.join(tmp, `inline-${i}.js`);
    fs.writeFileSync(file, block);
    execFileSync(process.execPath, ["--check", file]);
  });
});
