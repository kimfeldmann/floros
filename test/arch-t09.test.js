// ARCH-08 / T09 — one shared contract for CLI, runtime loader and codecs.
// Uses only the synthetic fixtures in test/fixtures/arch/ (the real
// entries.geojson is never touched). The runtime half of the contract is the
// extracted module js/floros-contract.js — the same file the page loads.
const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const root = path.resolve(__dirname, "..");
const C = require("../js/floros-contract.js");
const mixed = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/arch/mixed.geojson"), "utf8"));
const roundtrip = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/arch/roundtrip.geojson"), "utf8"));

test("T09: CLI rejects the invalid candidate naming id/index/field, valid fixture passes", () => {
  const bad = spawnSync(process.execPath, ["validate-entries.js", path.join(__dirname, "fixtures/arch/mixed.geojson")], { cwd: root, encoding: "utf8" });
  assert.equal(bad.status, 1, "mixed fixture must FAIL the CLI");
  assert.match(bad.stdout, /ERROR\s+id=bad-id \(entry 2\)\s+"id":/);
  const good = execFileSync(process.execPath, ["validate-entries.js", path.join(__dirname, "fixtures/arch/roundtrip.geojson")], { cwd: root, encoding: "utf8" });
  assert.match(good, /RESULT: PASS/);
});

test("T09: runtime parse keeps valid neighbours and diagnoses the invalid one with index/id/field", () => {
  const parsed = mixed.features.map((f, i) => C.parseLedgerFeature(f, i));
  assert.ok(parsed[0].entry && parsed[0].entry.id === 9001);
  assert.ok(!parsed[1].entry && /entry 2 \(id=bad-id\) — id:/.test(parsed[1].error), parsed[1].error);
  assert.ok(parsed[2].entry && parsed[2].entry.id === 9002);
  assert.ok(parsed[3].entry && parsed[3].entry.id === 9003);
});

test("T09: codec round trip preserves geometry, publication fields seed/group and per-kind lines", () => {
  for (const f of roundtrip.features) {
    const e = C.parseLedgerFeature(f, 0).entry;
    const back = C.entryToFeature(e);
    assert.deepEqual(back.geometry, f.geometry, "geometry round trip");
    assert.equal(back.properties.id, f.properties.id);
    assert.equal(back.properties.seed, f.properties.seed);
    assert.equal(back.properties.group, f.properties.group);
    assert.equal(back.properties.moved, f.properties.moved);
    assert.deepEqual(back.properties.tags, f.properties.tags);
    if (f.properties.kind === "initiative") {
      assert.equal(back.properties.when, f.properties.when);
      assert.equal(back.properties.status, 3, "initiative without status reads as Happening");
      assert.equal(back.properties.climate, undefined);
    } else {
      assert.equal(back.properties.climate, f.properties.climate);
      assert.equal(back.properties.when, undefined);
    }
    // and the written feature parses back to the same entry shape
    const e2 = C.parseLedgerFeature(back, 0).entry;
    assert.deepEqual(e2.coords, e.coords);
    assert.equal(e2.seed, e.seed);
    assert.equal(e2.group, e.group);
  }
});

test("T09: polygon ring policy — outer ring only, consistently, hole dropped with the same rule everywhere", () => {
  const e = C.parseLedgerFeature(mixed.features[3], 3).entry;
  assert.equal(e.type, "area");
  assert.equal(e.coords.length, 4, "outer ring without the repeated closing point");
  const back = C.entryToFeature(e);
  assert.equal(back.geometry.type, "Polygon");
  assert.equal(back.geometry.coordinates.length, 1, "export writes exactly the outer ring (holes are a documented, consistent deviation)");
  assert.equal(back.geometry.coordinates[0].length, 5, "closed ring on write");
});

test("T09: static relative-path loading works from the root and from a nested path", async () => {
  const { createStaticServer } = require("../tools/serve");
  // root serving
  const server = createStaticServer(root);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const p of ["/", "/index.html", "/js/floros-contract.js", "/js/floros-store.js", "/leaflet.js", "/entries.geojson"]) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
  }
  server.close();
  // nested serving: an isolated copy of the site inside a subfolder
  const os = require("node:os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "floros-nested-"));
  const sub = path.join(tmp, "sub");
  fs.mkdirSync(path.join(sub, "js"), { recursive: true });
  for (const f of ["index.html", "leaflet.js", "leaflet.css", "entries.geojson"]) fs.copyFileSync(path.join(root, f), path.join(sub, f));
  for (const f of ["floros-contract.js", "floros-store.js"]) fs.copyFileSync(path.join(root, "js", f), path.join(sub, "js", f));
  const server2 = createStaticServer(tmp);
  await new Promise((r) => server2.listen(0, "127.0.0.1", r));
  const base2 = `http://127.0.0.1:${server2.address().port}`;
  for (const p of ["/sub/", "/sub/index.html", "/sub/js/floros-contract.js", "/sub/js/floros-store.js", "/sub/entries.geojson"]) {
    const r = await fetch(base2 + p);
    assert.equal(r.status, 200, p);
  }
  server2.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
