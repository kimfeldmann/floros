// Audit-closure acceptance T01-T07 (TZ Floros_P01_R02_Audit_Closure, section 3).
// Drives the REAL UI in Chromium (tool buttons, map click, draft form, popup
// buttons) against the local static server. Test-only hooks (Storage prototype
// wrapping, navigator.locks stub, Date.now pin) are used ONLY to inject faults
// and force collisions — each use is reported in the check detail.
// Exit: 3 BLOCKED (no browser env), 1 FAIL (any check failed), 0 PASS.
const fs = require("node:fs");
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;
const FAIL_EXIT = 1;

function emit(status, result, line) {
  result.status = status;
  result.tool = "browser-t01-t07";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-t01-t07\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

async function freshPage(browser, base, seedFn, onNewDoc) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const dialogs = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  if (onNewDoc) await page.evaluateOnNewDocument(onNewDoc);
  if (seedFn) await page.evaluateOnNewDocument(seedFn);
  await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
      document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 }
  );
  return { page, dialogs };
}

async function ready(page) {
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
      document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 }
  );
}

// Begin a draft through the real UI and fill the form, but do NOT submit yet.
async function fillDraft(page, o) {
  await page.evaluate(() => {
    if (document.getElementById("addwrap").style.display === "none") document.getElementById("addBtn").click();
    if (window.tool !== "pin") document.getElementById("tool-pin").click();
  });
  await page.evaluate((lat, lng) => {
    window.map.fire("click", { latlng: window.L.latLng(lat, lng) });
  }, o.lat, o.lng);
  await page.waitForFunction(() => !document.getElementById("finishBtn").disabled, { timeout: 5000 });
  await page.evaluate(() => document.getElementById("finishBtn").click());
  await page.waitForSelector("#draftform", { visible: true, timeout: 5000 });
  await page.evaluate(() => {
    ["f-title", "f-climate", "f-desc", "f-email", "f-when"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
  });
  await page.type("#f-title", o.title);
  if (o.climate !== null) await page.type("#f-climate", o.climate || "Makes the street greener and cooler.");
  await page.type("#f-desc", o.desc || "A concrete local change.");
  if (o.email) await page.type("#f-email", o.email);
}

async function clickSubmit(page) {
  await page.evaluate(() => document.getElementById("submitBtn").click());
  await new Promise((r) => setTimeout(r, 600));
}

async function submitDraft(page, o) {
  await fillDraft(page, o);
  await clickSubmit(page);
}

const readContrib = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("scc-contributions") || "[]"));
const rawKey = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

// Test-only fault injection: make the NEXT getItem(key) throw (simulates a read fault).
async function armReadFault(page, key) {
  await page.evaluate((k) => {
    if (!window.__origGetItem) window.__origGetItem = Storage.prototype.getItem;
    const orig = window.__origGetItem;
    let armed = true;
    Storage.prototype.getItem = function (k2) {
      if (armed && k2 === k) { armed = false; throw new DOMException("injected read fault", "SecurityError"); }
      return orig.call(this, k2);
    };
  }, key);
}
async function disarmStorage(page) {
  await page.evaluate(() => {
    if (window.__origGetItem) { Storage.prototype.getItem = window.__origGetItem; window.__origGetItem = null; }
    if (window.__origSetItem) { Storage.prototype.setItem = window.__origSetItem; window.__origSetItem = null; }
  });
}
async function blockSetItem(page, keys) {
  await page.evaluate((ks) => {
    if (!window.__origSetItem) window.__origSetItem = Storage.prototype.setItem;
    const orig = window.__origSetItem;
    Storage.prototype.setItem = function (k, v) {
      if (ks.indexOf(k) !== -1) throw new DOMException("blocked by test", "QuotaExceededError");
      return orig.call(this, k, v);
    };
  }, keys);
}
// Test-only: after the next successful setItem(key), make the following getItem(key) throw
// (simulates a failed diagnostic read-back after a confirmed write).
async function armReadbackFault(page, key) {
  await page.evaluate((k) => {
    if (!window.__origSetItem) window.__origSetItem = Storage.prototype.setItem;
    if (!window.__origGetItem) window.__origGetItem = Storage.prototype.getItem;
    const origSet = window.__origSetItem, origGet = window.__origGetItem;
    let armed = false;
    Storage.prototype.setItem = function (k2, v) {
      const r = origSet.call(this, k2, v);
      if (k2 === k) armed = true;
      return r;
    };
    Storage.prototype.getItem = function (k2) {
      if (armed && k2 === k) { armed = false; throw new DOMException("injected read-back fault", "SecurityError"); }
      return origGet.call(this, k2);
    };
  }, key);
}
// Test-only: pin Date.now() to a fixed value so two drafts get the same proposed id.
async function pinNow(page, v) {
  await page.evaluate((val) => { Date.now = () => val; }, v);
}

const stubLocks = () => {
  Object.defineProperty(Navigator.prototype, "locks", { get: function () { return undefined; }, configurable: true });
};

async function main() {
  let puppeteer;
  try {
    puppeteer = require("puppeteer");
  } catch (err) {
    emit("BLOCKED", { reason: "puppeteer is not installed (run `npm install` first)" }, "puppeteer missing");
    return;
  }
  const root = path.resolve(__dirname, "..");
  const server = createStaticServer(root);
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  } catch (err) {
    server.close();
    emit("BLOCKED", { reason: `Chromium could not be launched: ${String(err.message).split("\n")[0]}` }, "no chromium");
    return;
  }

  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? null : String(detail) });
  const version = await browser.version();

  try {
    /* ================= T01 — read fault during submit (with Web Locks) ================= */
    {
      const seed = () => {
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 1760000000001, local: true, title: "T01 existing draft", coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] }
        ]));
      };
      const { page, dialogs } = await freshPage(browser, base, seed);
      const beforeBytes = await rawKey(page, "scc-contributions");

      await armReadFault(page, "scc-contributions"); // inject: first read inside the write op fails
      await fillDraft(page, { title: "T01 new draft", lat: 59.437, lng: 24.754, email: "t01@example.ee" });
      await clickSubmit(page);

      const afterBytes = await rawKey(page, "scc-contributions");
      const memLen = await page.evaluate(() => window.contributions.length);
      const formVisible = await page.evaluate(() => document.getElementById("draftform").style.display === "block");
      const titleVal = await page.evaluate(() => document.getElementById("f-title").value);
      check("T01: read fault before commit leaves old bytes unchanged, no false success, form keeps values",
        afterBytes === beforeBytes && memLen === 1 && formVisible && titleVal === "T01 new draft" &&
        dialogs.some((m) => /Could not save|Ei saanud|Another tab|Teine vahekaart/.test(m)),
        `bytesSame=${afterBytes === beforeBytes} mem=${memLen} form=${formVisible} title=${titleVal} dialogs=${JSON.stringify(dialogs)}`);

      await disarmStorage(page);
      await clickSubmit(page); // retry the SAME form without editing or redrawing
      const stored = await readContrib(page);
      check("T01: retry after fault writes exactly one new draft; old draft intact",
        stored.length === 2 && stored.some((e) => e.title === "T01 existing draft") &&
        stored.filter((e) => e.title === "T01 new draft").length === 1,
        JSON.stringify(stored.map((e) => e.title)));
      await page.close();
    }

    /* ================= T02 — two real tabs, Web Locks AND no-locks overlap ================= */
    {
      // (a) with Web Locks: two tabs, stale snapshot in tab 2 (storage-event reload stubbed)
      const ctx = await browser.createBrowserContext();
      const mk = async () => {
        const p = await ctx.newPage();
        await p.setViewport({ width: 1280, height: 900 });
        const dialogs = [];
        p.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
        await p.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
        await ready(p);
        return { p, dialogs };
      };
      const t1 = await mk();
      const t2 = await mk();
      await t1.p.evaluate(() => localStorage.clear());
      await t1.p.reload({ waitUntil: "domcontentloaded" }); await ready(t1.p);
      await t2.p.reload({ waitUntil: "domcontentloaded" }); await ready(t2.p);
      await t2.p.evaluate(() => { window.reloadLocalState = function () {}; }); // stale in-memory snapshot
      await submitDraft(t1.p, { title: "T02 locks tab one", lat: 59.445, lng: 24.765 });
      await submitDraft(t2.p, { title: "T02 locks tab two", lat: 59.446, lng: 24.766 });
      let titles = (await readContrib(t1.p)).map((e) => e.title).sort();
      check("T02 (Web Locks): both tabs' independent writes survive", titles.join("|") === "T02 locks tab one|T02 locks tab two", titles.join("|"));
      await t1.p.reload({ waitUntil: "domcontentloaded" }); await ready(t1.p);
      await t2.p.reload({ waitUntil: "domcontentloaded" }); await ready(t2.p);
      const m1 = await t1.p.evaluate(() => window.contributions.length);
      const m2 = await t2.p.evaluate(() => window.contributions.length);
      check("T02 (Web Locks): after reload both pages see both records", m1 === 2 && m2 === 2, `t1=${m1} t2=${m2}`);
      await ctx.close();

      // (b) no Web Locks + controlled overlap: stale read in tab 2 with an
      // independent record injected between the stale read and the write
      // (simulated exactly as the audit did: hook getItem to write directly).
      const ctx2 = await browser.createBrowserContext();
      const mk2 = async () => {
        const p = await ctx2.newPage();
        await p.setViewport({ width: 1280, height: 900 });
        await p.evaluateOnNewDocument(stubLocks);
        const dialogs = [];
        p.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
        await p.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
        await ready(p);
        return { p, dialogs };
      };
      const f1 = await mk2();
      const f2 = await mk2();
      check("T02 (no locks): locks really stubbed out",
        (await f1.p.evaluate(() => window.hasLocks())) === false && (await f2.p.evaluate(() => window.hasLocks())) === false);
      await f1.p.evaluate(() => localStorage.clear());
      await f1.p.reload({ waitUntil: "domcontentloaded" }); await ready(f1.p);
      await f2.p.reload({ waitUntil: "domcontentloaded" }); await ready(f2.p);
      await f2.p.evaluate(() => { window.reloadLocalState = function () {}; });
      await submitDraft(f1.p, { title: "T02fb tab one", lat: 59.447, lng: 24.767 });
      // Tab 2: when the app reads scc-contributions, inject an independent record
      // directly into storage AFTER capturing the stale value (audit's overlap).
      await f2.p.evaluate(() => {
        const origGet = Storage.prototype.getItem;
        window.__injected = false;
        Storage.prototype.getItem = function (k) {
          const v = origGet.call(this, k);
          if (k === "scc-contributions" && !window.__injected && window.__armOverlap) {
            window.__injected = true;
            origGet.call(this, "x"); // keep hook simple
            Storage.prototype.setItem.call(this, "scc-contributions", JSON.stringify(
              JSON.parse(v || "[]").concat([{ id: 1760000000099, local: true, title: "T02fb injected", coords: [[59.45, 24.77]], type: "pin", kind: "proposal", category: "move", status: 0, date: "2026-01-02", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] }])
            ));
          }
          return v;
        };
        window.__armOverlap = true;
      });
      await fillDraft(f2.p, { title: "T02fb tab two", lat: 59.448, lng: 24.768 });
      await clickSubmit(f2.p);
      const fbStored = await readContrib(f1.p);
      const fbTitles = fbStored.map((e) => e.title).sort();
      const sawConflict = f2.dialogs.some((m) => /Another tab|Teine vahekaart|Could not save|Ei saanud/.test(m));
      const injectedKept = fbTitles.includes("T02fb injected");
      const tabOneKept = fbTitles.includes("T02fb tab one");
      check("T02 (no locks, overlapped stale read): no silent overwrite — injected + tab1 records kept, tab2 refused or merged safely",
        injectedKept && tabOneKept && (sawConflict || fbTitles.includes("T02fb tab two")),
        `titles=${fbTitles.join("|")} conflictAlert=${sawConflict}`);
      // the form must still be editable right after the refused conflict
      const formStill = await f2.p.evaluate(() => document.getElementById("draftform").style.display === "block" &&
        document.getElementById("f-title").value === "T02fb tab two");
      check("T02 (no locks): after conflict the form is still editable with its values", formStill);
      // retry the SAME open form with the injection disarmed — no reload, no edits
      await f2.p.evaluate(() => { window.__armOverlap = false; });
      await clickSubmit(f2.p);
      const finalTitles = (await readContrib(f1.p)).map((e) => e.title).sort();
      check("T02 (no locks): retry of the same form succeeds; all three records present",
        finalTitles.join("|") === "T02fb injected|T02fb tab one|T02fb tab two",
        `titles=${finalTitles.join("|")}`);
      await f1.p.reload({ waitUntil: "domcontentloaded" }); await ready(f1.p);
      await f2.p.reload({ waitUntil: "domcontentloaded" }); await ready(f2.p);
      const r1 = await f1.p.evaluate(() => window.contributions.length);
      const r2 = await f2.p.evaluate(() => window.contributions.length);
      check("T02 (no locks): after reload both tabs see all three records", r1 === 3 && r2 === 3, `t1=${r1} t2=${r2}`);
      await ctx2.close();
    }

    /* ================= T03 — empty / corrupt / mixed / bad geometry ================= */
    {
      // (a) corrupt container: bytes must survive a write attempt
      const seedCorrupt = () => { localStorage.setItem("scc-contributions", "{not valid json"); };
      const c1 = await freshPage(browser, base, seedCorrupt);
      const corruptBytes = await rawKey(c1.page, "scc-contributions");
      await submitDraft(c1.page, { title: "T03 onto corrupt", lat: 59.437, lng: 24.754 });
      const afterCorrupt = await rawKey(c1.page, "scc-contributions");
      const diag = await c1.page.evaluate(() => window.LS_DIAG["scc-contributions"] || []);
      check("T03 (a): corrupt container — write refused, original bytes intact, diagnostics recorded",
        afterCorrupt === corruptBytes && afterCorrupt === "{not valid json" && diag.length > 0,
        `bytesSame=${afterCorrupt === corruptBytes} diag=${JSON.stringify(diag)}`);
      await c1.page.close();

      // (b) mixed collection + bad geometry: healthy kept, damaged not irreversibly lost
      const seedMixed = () => {
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 1760000000011, local: true, title: "T03 healthy", coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { id: 1760000000012, local: true, title: "T03 bad geom type", coords: [[59.44, 24.75]], type: "circle", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { id: 1760000000013, local: true, title: "T03 bad coords", coords: [[59.44, "x"]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { id: 1760000000014, local: true, title: "T03 short line", coords: [[59.44, 24.75]], type: "line", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { id: 1760000000015, local: true, title: "T03 nonfinite", coords: [[1e400, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { broken: true }
        ]));
        localStorage.setItem("scc-comments", JSON.stringify({
          "seed:101": [{ name: "Ann", text: "ok" }, { bad: 1 }, { name: "Bo", text: "fine" }],
          "999": "notalist"
        }));
      };
      const c2 = await freshPage(browser, base, seedMixed);
      const mixed = await c2.page.evaluate(() => ({
        contribs: window.contributions.map((e) => e.title),
        comments: window.extraComments,
        diag: window.LS_DIAG
      }));
      check("T03 (b): only the healthy draft survives load; bad geometry/types dropped; healthy comments kept",
        mixed.contribs.length === 1 && mixed.contribs[0] === "T03 healthy" &&
        (mixed.comments["seed:101"] || []).length === 2 && !("999" in mixed.comments),
        JSON.stringify(mixed.contribs) + " " + JSON.stringify(mixed.comments));
      const rawBefore = await rawKey(c2.page, "scc-contributions");
      await submitDraft(c2.page, { title: "T03 after mixed", lat: 59.437, lng: 24.754 });
      const afterMixed = await readContrib(c2.page);
      const quarantine = await rawKey(c2.page, "scc-quarantine:scc-contributions");
      check("T03 (b): write after mixed load keeps healthy + new, original raw preserved in quarantine (no irreversible loss)",
        afterMixed.length === 2 && afterMixed.some((e) => e.title === "T03 healthy") && afterMixed.some((e) => e.title === "T03 after mixed") &&
        quarantine === rawBefore,
        `titles=${JSON.stringify(afterMixed.map((e) => e.title))} quarantineSame=${quarantine === rawBefore}`);
      // verify on a SECOND page of the same context (shares localStorage; the seed does not re-run)
      const v = await c2.page.browserContext().newPage();
      await v.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await ready(v);
      const afterReload = await v.evaluate(() => window.contributions.map((e) => e.title));
      check("T03 (b): fresh page load after re-write shows the same healthy set", afterReload.length === 2, JSON.stringify(afterReload));
      await v.close();
      await c2.page.close();
    }

    /* ================= T04 — forced identical proposed id ================= */
    {
      const { page, dialogs } = await freshPage(browser, base);
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);
      await pinNow(page, 1760000000500); // both drafts get the same proposed id
      await submitDraft(page, { title: "T04 first", lat: 59.437, lng: 24.754 });
      await submitDraft(page, { title: "T04 second", lat: 59.440, lng: 24.760 });
      let stored = await readContrib(page);
      const ids = stored.map((e) => e.id);
      check("T04: two drafts with the same proposed id get two distinct identities, both stored",
        stored.length === 2 && new Set(ids).size === 2, `titles=${JSON.stringify(stored.map((e) => e.title))} ids=${JSON.stringify(ids)}`);
      // retry the same operation: block write, submit, unblock, re-click same form
      await blockSetItem(page, ["scc-contributions"]);
      await pinNow(page, 1760000000501);
      await fillDraft(page, { title: "T04 retry me", lat: 59.433, lng: 24.748 });
      await clickSubmit(page);
      await disarmStorage(page);
      await clickSubmit(page); // same form, same draft id, no edits
      stored = await readContrib(page);
      check("T04: retry of the same operation creates exactly one record",
        stored.filter((e) => e.title === "T04 retry me").length === 1 && stored.length === 3,
        JSON.stringify(stored.map((e) => e.title)));
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);
      const layers = await page.evaluate(() => Object.keys(window.entryLayers || {}));
      const mem = await page.evaluate(() => window.contributions.map((e) => e.id));
      check("T04: after reload cards/layers are keyed per identity (no collision)",
        new Set(mem).size === 3 && layers.length === mem.length + 6 /* 6 published seeds */,
        `layers=${JSON.stringify(layers)}`);
      await page.close();
    }

    /* ================= T05 — legacy draft without `local`, numeric-id collision, public link ================= */
    {
      const seed = () => {
        localStorage.setItem("scc-contributions", JSON.stringify([
          // OLD format: no `local` flag (pre-fix draft, Date.now id)
          { id: 1760000000021, title: "T05 legacy no-local draft", coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2025-12-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          // collision: local draft sharing published numeric id 101
          { id: 101, local: true, title: "T05 local 101", coords: [[59.45, 24.76]], type: "pin", kind: "proposal", category: "move", status: 0, date: "2026-01-02", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] }
        ]));
        localStorage.setItem("scc-votes", JSON.stringify({ "1760000000021": "up", "101": "down" }));
        localStorage.setItem("scc-comments", JSON.stringify({ "1760000000021": [{ name: "Ann", text: "legacy vote pair" }] }));
        localStorage.setItem("scc-watchlist", JSON.stringify([1760000000021]));
      };
      const { page } = await freshPage(browser, base, seed);
      const st = await page.evaluate(() => ({
        contribs: window.contributions.map((c) => ({ id: c.id, local: c.local, title: c.title })),
        votes: window.localVotes,
        comments: Object.keys(window.extraComments),
        watch: window.watchlist,
        layers: Object.keys(window.entryLayers || {})
      }));
      const legacy = st.contribs.find((c) => c.id === 1760000000021);
      check("T05: legacy draft without `local` normalized to local origin; its vote bound to local:<id> after reload-independent load",
        legacy && legacy.local === true && st.votes["local:1760000000021"] === "up" &&
        st.comments.includes("local:1760000000021") && st.watch.includes("local:1760000000021"),
        JSON.stringify(st));
      check("T05: local draft with numeric id 101 coexists with published 101 — separate layer keys",
        st.layers.includes("seed:101") && st.layers.includes("local:101") && st.contribs.some((c) => c.id === 101 && c.local),
        JSON.stringify(st.layers));
      // public permalink must open the PUBLISHED object
      const p2 = await browser.newPage();
      await p2.setViewport({ width: 1280, height: 900 });
      await p2.evaluateOnNewDocument(seed);
      await p2.goto(`${base}/index.html#e/101`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await ready(p2);
      await new Promise((r) => setTimeout(r, 1500)); // flyToEntry has a 900ms popup delay
      const popup = await p2.evaluate(() => {
        const el = document.querySelector(".leaflet-popup-content .pop-title");
        return el ? el.textContent : null;
      });
      check("T05: public link #e/101 opens the published entry, not the colliding local draft",
        popup !== null && !popup.includes("T05 local 101"), `popup=${popup}`);
      await p2.close();
      // card click for the local 101 opens the local object
      const localPopup = await page.evaluate(() => {
        const e = window.contributions.filter((x) => x.id === 101)[0];
        window.flyToEntry(e);
        return new Promise((res) => setTimeout(() => {
          const el = document.querySelector(".leaflet-popup-content .pop-title");
          res(el ? el.textContent : null);
        }, 1200));
      });
      check("T05: clicking the local draft's card opens the local object", localPopup === "T05 local 101", `popup=${localPopup}`);
      await page.close();
    }

    /* ================= T06 — reaction write failures preserve old values ================= */
    {
      const { page, dialogs } = await freshPage(browser, base);
      await page.evaluate(() => localStorage.clear());
      // seed AFTER load so a later reload does not re-apply the seed
      await page.evaluate(() => { localStorage.setItem("scc-votes", JSON.stringify({ "seed:101": "up" })); });
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);
      await page.evaluate(() => window.flyToEntry(window.allEntries().filter((e) => e.id === 101 && !e.local)[0]));
      await new Promise((r) => setTimeout(r, 1200));
      await page.waitForSelector("#disagree-btn", { timeout: 10000 });

      await blockSetItem(page, ["scc-votes"]);
      await page.evaluate(() => document.getElementById("disagree-btn").click()); // want down, stored up
      await new Promise((r) => setTimeout(r, 400));
      let memVote = await page.evaluate(() => window.localVotes["seed:101"]);
      let storedVotes = JSON.parse(await rawKey(page, "scc-votes"));
      check("T06: failed down vote keeps previous value in memory and storage, alert shown",
        memVote === "up" && storedVotes["seed:101"] === "up" && dialogs.some((m) => /Could not save|Ei saanud/.test(m)),
        `mem=${memVote} stored=${storedVotes["seed:101"]}`);
      await disarmStorage(page);
      await page.evaluate(() => document.getElementById("disagree-btn").click());
      await new Promise((r) => setTimeout(r, 400));
      storedVotes = JSON.parse(await rawKey(page, "scc-votes"));
      memVote = await page.evaluate(() => window.localVotes["seed:101"]);
      check("T06: retry stores down exactly once", storedVotes["seed:101"] === "down" && memVote === "down", JSON.stringify(storedVotes));

      // opposite direction: down -> up failure
      await blockSetItem(page, ["scc-votes"]);
      await page.evaluate(() => document.getElementById("agree-btn").click());
      await new Promise((r) => setTimeout(r, 400));
      memVote = await page.evaluate(() => window.localVotes["seed:101"]);
      storedVotes = JSON.parse(await rawKey(page, "scc-votes"));
      check("T06: failed up vote (down->up) also preserves down", memVote === "down" && storedVotes["seed:101"] === "down", `mem=${memVote}`);
      await disarmStorage(page);

      // comment failure keeps input and storage
      await blockSetItem(page, ["scc-comments"]);
      await page.evaluate(() => {
        const inp = document.querySelector("#cmt-input");
        inp.value = "T06 comment";
        document.getElementById("cmt-post").click();
      });
      await new Promise((r) => setTimeout(r, 400));
      const commentsAfter = await rawKey(page, "scc-comments");
      const inputKept = await page.evaluate(() => {
        const inp = document.querySelector("#cmt-input");
        return inp ? inp.value : null;
      });
      check("T06: failed comment keeps storage unchanged and input available for retry",
        (commentsAfter === null || commentsAfter === "{}") && inputKept === "T06 comment",
        `comments=${commentsAfter} input=${inputKept}`);
      await disarmStorage(page);
      await page.evaluate(() => document.getElementById("cmt-post").click());
      await new Promise((r) => setTimeout(r, 400));
      const commentsFinal = JSON.parse(await rawKey(page, "scc-comments") || "{}");
      check("T06: comment retry stores exactly one comment under seed:101",
        (commentsFinal["seed:101"] || []).filter((c) => c.text === "T06 comment").length === 1,
        JSON.stringify(commentsFinal));

      // watchlist failure
      await blockSetItem(page, ["scc-watchlist"]);
      await page.evaluate(() => document.getElementById("follow-btn").click());
      await new Promise((r) => setTimeout(r, 400));
      let watch = await page.evaluate(() => window.watchlist.slice());
      const watchStored = await rawKey(page, "scc-watchlist");
      check("T06: failed follow keeps watchlist unchanged in memory and storage",
        watch.length === 0 && (watchStored === null || watchStored === "[]"), `mem=${JSON.stringify(watch)} stored=${watchStored}`);
      await disarmStorage(page);
      await page.evaluate(() => document.getElementById("follow-btn").click());
      await new Promise((r) => setTimeout(r, 400));
      watch = await page.evaluate(() => window.watchlist.slice());
      check("T06: follow retry stores seed:101 once", watch.length === 1 && watch[0] === "seed:101", JSON.stringify(watch));
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);
      const after = await page.evaluate(() => ({ v: window.localVotes["seed:101"], c: (window.extraComments["seed:101"] || []).length, w: window.watchlist }));
      check("T06: after reload all reactions consistent", after.v === "down" && after.c === 1 && after.w.length === 1, JSON.stringify(after));
      await page.close();
    }

    /* ================= T07 — three saves, independent field oracle, setItem fault + same-form retry, read-back fault ================= */
    {
      const { page, dialogs } = await freshPage(browser, base);
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);

      const drafts = [
        { title: "T07 one", lat: 59.437, lng: 24.754, email: "one@example.ee", desc: "first desc" },
        { title: "T07 two", lat: 59.440, lng: 24.760, email: "two@example.ee", desc: "second desc" },
        { title: "T07 three", lat: 59.433, lng: 24.748, email: "three@example.ee", desc: "third desc" }
      ];
      await submitDraft(page, drafts[0]);
      await submitDraft(page, drafts[1]);
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);
      // third save with a setItem fault, then retry the SAME form without edits
      await blockSetItem(page, ["scc-contributions"]);
      await fillDraft(page, drafts[2]);
      await clickSubmit(page);
      const midStored = await readContrib(page);
      const noFalseOk = !dialogs.some((m) => /saved|saved on this device/i.test(m)) && dialogs.some((m) => /Could not save|Ei saanud/.test(m));
      await disarmStorage(page);
      await clickSubmit(page); // same form, no redraw, no edits
      await page.reload({ waitUntil: "domcontentloaded" }); await ready(page);
      const stored = await readContrib(page);
      check("T07: three saves survive reloads; failed save gave no false confirmation; same-form retry adds exactly one record",
        stored.length === 3 && midStored.length === 2 && noFalseOk,
        `mid=${midStored.length} final=${stored.length}`);
      // independent oracle: compare every stored field against the expected values
      const oracle = await page.evaluate((expected) => {
        const stored = JSON.parse(localStorage.getItem("scc-contributions"));
        return stored.map((rec, i) => {
          const e = expected[i];
          return {
            title: rec.title === e.title,
            email: rec.email === e.email,
            desc: rec.desc === e.desc,
            date: typeof rec.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rec.date),
            when: typeof rec.when === "string",
            pending: rec.pending === true,
            local: rec.local === true,
            type: rec.type === "pin",
            kind: rec.kind === "proposal",
            category: rec.category === "green",
            status: rec.status === 0,
            tags: Array.isArray(rec.tags),
            coords: Array.isArray(rec.coords) && rec.coords.length === 1 &&
              Math.abs(rec.coords[0][0] - e.lat) < 1e-4 && Math.abs(rec.coords[0][1] - e.lng) < 1e-4,
            noLeafletRefs: JSON.stringify(rec).indexOf("leaflet") === -1
          };
        });
      }, drafts);
      const allFields = oracle.length === 3 && oracle.every((f) => Object.values(f).every(Boolean));
      check("T07: all fields (incl. email/date/when/pending) match the independent oracle; records are plain data",
        allFields, JSON.stringify(oracle));

      // read-back fault after a confirmed write must stay a success
      const dlgBefore = dialogs.length;
      await armReadbackFault(page, "scc-contributions");
      await submitDraft(page, { title: "T07 readback", lat: 59.442, lng: 24.762 });
      const stored4 = await readContrib(page);
      const failAlert = dialogs.slice(dlgBefore).some((m) => /Could not save|Ei saanud/.test(m));
      check("T07: confirmed write stays successful when the diagnostic read-back fails",
        stored4.length === 4 && stored4.some((e) => e.title === "T07 readback") && !failAlert,
        `stored=${stored4.length} failAlert=${failAlert}`);
      await page.close();
    }

    const failed = checks.filter((c) => !c.ok);
    emit(failed.length ? "FAIL" : "PASS", { browser: version, url: `${base}/index.html`, checks },
      failed.length ? failed.map((c) => c.name).join(" | ") : `${checks.length}/${checks.length} checks passed`);
  } catch (err) {
    const message = String(err && err.message || err).split("\n")[0];
    emit("FAIL", { browser: version, url: base, error: message, checks }, message);
  } finally {
    await browser.close().catch(() => {});
    server.close();
  }
}

main().catch((err) => {
  emit("BLOCKED", { reason: `environment failure before browser start: ${String(err && err.message || err).split("\n")[0]}` }, "env failure");
});
