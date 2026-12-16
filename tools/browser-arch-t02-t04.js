// ARCH-02 / ARCH-03 — T02, T03, T04 (TZ Floros_Architecture_CODE v1.0).
// Two real pages on one origin, controlled fault injection via Storage
// prototype wrapping and a navigator.locks stub (test-only hooks, same
// technique as the shipped tools/browser-t01-t07.js; each use is reported
// in check details). Synthetic data only, isolated browser profile.
// Exit: 3 BLOCKED, 1 FAIL, 0 PASS.
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3, FAIL_EXIT = 1;
function emit(status, result, line) {
  result.tool = "browser-arch-t02-t04";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-arch-t02-t04\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

const stubLocks = () => {
  Object.defineProperty(Navigator.prototype, "locks", { get: function () { return undefined; }, configurable: true });
};
const readContrib = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("scc-contributions") || "[]"));
const rawKey = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

async function mkPage(ctx, base, onNewDoc) {
  const page = await ctx.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const dialogs = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  if (onNewDoc) await page.evaluateOnNewDocument(onNewDoc);
  await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  await page.waitForFunction(
    () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
          document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 });
  return { page, dialogs };
}
async function fillDraft(page, o) {
  await page.evaluate(() => {
    if (document.getElementById("addwrap").style.display === "none") document.getElementById("addBtn").click();
    if (window.tool !== "pin") document.getElementById("tool-pin").click();
  });
  await page.evaluate((lat, lng) => { window.map.fire("click", { latlng: window.L.latLng(lat, lng) }); }, o.lat, o.lng);
  await page.waitForFunction(() => !document.getElementById("finishBtn").disabled, { timeout: 5000 });
  await page.evaluate(() => document.getElementById("finishBtn").click());
  await page.waitForSelector("#draftform", { visible: true, timeout: 5000 });
  await page.type("#f-title", o.title);
  await page.type("#f-climate", "Synthetic climate line.");
  await page.type("#f-desc", "Synthetic description.");
}
async function clickSubmit(page) {
  await page.evaluate(() => document.getElementById("submitBtn").click());
  await new Promise((r) => setTimeout(r, 700));
}

async function main() {
  let puppeteer;
  try { puppeteer = require("puppeteer"); }
  catch (err) { emit("BLOCKED", { reason: "puppeteer not installed" }, "puppeteer missing"); return; }
  const root = path.resolve(__dirname, "..");
  const server = createStaticServer(root);
  await new Promise((res, rej) => { server.once("error", rej); server.listen(0, "127.0.0.1", res); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try { browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] }); }
  catch (err) { server.close(); emit("BLOCKED", { reason: "no chromium" }, "no chromium"); return; }

  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail == null ? null : String(detail) });
  const version = await browser.version();

  try {
    /* ============ T02a — Web Locks present: two tabs, independent writes both survive ============ */
    {
      const ctx = await browser.createBrowserContext();
      const a = await mkPage(ctx, base), b = await mkPage(ctx, base);
      check("T02a: Web Locks available in both pages",
        (await a.page.evaluate(() => window.hasLocks())) && (await b.page.evaluate(() => window.hasLocks())));
      await a.page.evaluate(() => localStorage.clear());
      await a.page.reload({ waitUntil: "domcontentloaded" });
      await a.page.waitForFunction(() => window.contributions && document.querySelector("#map.leaflet-container"), { timeout: 30000 });
      await b.page.reload({ waitUntil: "domcontentloaded" });
      await b.page.waitForFunction(() => window.contributions && document.querySelector("#map.leaflet-container"), { timeout: 30000 });
      await b.page.evaluate(() => { window.reloadLocalState = function () {}; }); // stale in-memory base
      await fillDraft(a.page, { title: "T02a alpha tab", lat: 59.445, lng: 24.765 }); await clickSubmit(a.page);
      await fillDraft(b.page, { title: "T02a beta tab", lat: 59.446, lng: 24.766 }); await clickSubmit(b.page);
      const titles = (await readContrib(a.page)).map((e) => e.title).sort();
      check("T02a (locks): both overlapping writes committed", titles.join("|") === "T02a alpha tab|T02a beta tab", titles.join("|"));
      await a.page.reload({ waitUntil: "domcontentloaded" });
      await a.page.waitForFunction(() => window.contributions && window.contributions.length === 2, { timeout: 30000 });
      check("T02a (locks): after reload the page sees both records",
        (await a.page.evaluate(() => window.contributions.length)) === 2);
      await ctx.close();
    }

    /* ============ T02b — no Web Locks: stale snapshot + interleaved write => explicit refusal ============ */
    {
      const ctx = await browser.createBrowserContext();
      const a = await mkPage(ctx, base, stubLocks), b = await mkPage(ctx, base, stubLocks);
      check("T02b: locks really absent", !(await a.page.evaluate(() => window.hasLocks())) && !(await b.page.evaluate(() => window.hasLocks())));
      await a.page.evaluate(() => localStorage.clear());
      for (const t of [a, b]) {
        await t.page.reload({ waitUntil: "domcontentloaded" });
        await t.page.waitForFunction(() => window.contributions && document.querySelector("#map.leaflet-container"), { timeout: 30000 });
      }
      await b.page.evaluate(() => { window.reloadLocalState = function () {}; });
      await fillDraft(a.page, { title: "T02b first", lat: 59.447, lng: 24.767 }); await clickSubmit(a.page);
      // overlap: when tab b's writer re-reads the key, inject an independent record
      // straight into storage AFTER the stale snapshot was taken
      await b.page.evaluate(() => {
        const origGet = Storage.prototype.getItem;
        const origSet = Storage.prototype.setItem;
        let done = false;
        Storage.prototype.getItem = function (k) {
          const v = origGet.call(this, k);
          if (!done && k === "scc-contributions" && v !== null && JSON.parse(v).length === 1) {
            done = true;
            const arr = JSON.parse(v);
            arr.push({ id: 1760000000099, local: true, title: "T02b injected", coords: [[59.448, 24.768]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-05", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] });
            origSet.call(this, k, JSON.stringify(arr));
          }
          return v;
        };
      });
      await fillDraft(b.page, { title: "T02b stale write", lat: 59.449, lng: 24.769 }); await clickSubmit(b.page);
      const stored = (await readContrib(a.page)).map((e) => e.title).sort();
      const refused = b.dialogs.some((m) => /Another tab|Teine vahekaart/.test(m));
      const formKept = await b.page.evaluate(() => document.getElementById("f-title").value === "T02b stale write");
      check("T02b (no locks): overlapping write refused explicitly; prior bytes and form input intact",
        refused && formKept && stored.join("|") === "T02b first|T02b injected",
        `refused=${refused} formKept=${formKept} stored=${stored.join("|")}`);
      await ctx.close();
    }

    /* ============ T03 — fault points of the write cycle ============ */
    {
      const ctx = await browser.createBrowserContext();
      const { page } = await mkPage(ctx, base);
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.contributions && document.querySelector("#map.leaflet-container"), { timeout: 30000 });
      const rec = (id, title) => ({ id, local: true, title, coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] });

      // (a) fresh read fault inside the write op => refusal, old bytes unchanged
      await page.evaluate(() => {
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 1760000000001, local: true, title: "T03 original", coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] }]));
      });
      const before = await rawKey(page, "scc-contributions");
      await page.evaluate(() => {
        const orig = Storage.prototype.getItem;
        window.__origGet = orig;
        let armed = true;
        Storage.prototype.getItem = function (k) { if (armed && k === "scc-contributions") { armed = false; throw new DOMException("injected read fault", "SecurityError"); } return orig.call(this, k); };
      });
      const resA = await page.evaluate((r) => window.commitStored("scc-contributions", window.contributions, (fresh, base) => window.deltaAppendContribution(fresh, base, r)), rec(1760000000002, "T03 read-fault"));
      const afterA = await rawKey(page, "scc-contributions");
      check("T03a: fresh-read failure refuses the write; original bytes unchanged",
        resA === "error" && afterA === before, `res=${resA} bytesSame=${afterA === before}`);
      await page.evaluate(() => { Storage.prototype.getItem = window.__origGet; });

      // (b) write fault (setItem throws) => refusal, original bytes unchanged
      await page.evaluate(() => {
        const orig = Storage.prototype.setItem;
        window.__origSet = orig;
        Storage.prototype.setItem = function (k) { if (k === "scc-contributions") throw new DOMException("injected write fault", "QuotaExceededError"); return orig.apply(this, arguments); };
      });
      const resB = await page.evaluate((r) => window.commitStored("scc-contributions", window.contributions, (fresh, base) => window.deltaAppendContribution(fresh, base, r)), rec(1760000000003, "T03 write-fault"));
      const afterB = await rawKey(page, "scc-contributions");
      check("T03b: write failure refuses with error; original bytes unchanged",
        resB === "error" && afterB === before, `res=${resB} bytesSame=${afterB === before}`);
      await page.evaluate(() => { Storage.prototype.setItem = window.__origSet; });

      // (c) diagnostic read-back fault AFTER a confirmed write => still ok, data persisted
      await page.evaluate(() => {
        const origSet = Storage.prototype.setItem, origGet = Storage.prototype.getItem;
        window.__origSet2 = origSet; window.__origGet2 = origGet;
        let armed = false;
        Storage.prototype.setItem = function (k, v) { const r = origSet.call(this, k, v); if (k === "scc-contributions") armed = true; return r; };
        Storage.prototype.getItem = function (k) { if (armed && k === "scc-contributions") { armed = false; throw new DOMException("injected read-back fault", "SecurityError"); } return origGet.call(this, k); };
      });
      const resC = await page.evaluate((r) => window.commitStored("scc-contributions", window.contributions, (fresh, base) => window.deltaAppendContribution(fresh, base, r)), rec(1760000000004, "T03 readback-fault"));
      await page.evaluate(() => { Storage.prototype.setItem = window.__origSet2; Storage.prototype.getItem = window.__origGet2; });
      const storedC = (await readContrib(page)).map((e) => e.title);
      check("T03c: read-back fault after confirmed write still reports ok and persists",
        resC === "ok" && storedC.indexOf("T03 readback-fault") !== -1, `res=${resC} stored=${JSON.stringify(storedC)}`);
      await ctx.close();
    }

    /* ============ T04 — quarantine failure must refuse the overwrite ============ */
    {
      const ctx = await browser.createBrowserContext();
      const { page } = await mkPage(ctx, base, () => {
        if (localStorage.getItem("__t04seeded")) return; // seed once: evaluateOnNewDocument re-runs on reload
        localStorage.setItem("__t04seeded", "1");
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 1760000000011, local: true, title: "T04 healthy", coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { id: "not-a-number", title: 42 }
        ]));
      });
      const origBytes = await rawKey(page, "scc-contributions");
      // main key writable, quarantine key blocked
      await page.evaluate(() => {
        const orig = Storage.prototype.setItem;
        window.__origSet3 = orig;
        Storage.prototype.setItem = function (k, v) {
          if (k === "scc-quarantine:scc-contributions") throw new DOMException("quarantine blocked by test", "QuotaExceededError");
          return orig.call(this, k, v);
        };
      });
      const rec = { id: 1760000000012, local: true, title: "T04 new", coords: [[59.441, 24.751]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-02", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] };
      const res = await page.evaluate((r) => window.commitStored("scc-contributions", window.contributions, (fresh, base) => window.deltaAppendContribution(fresh, base, r)), rec);
      const afterBytes = await rawKey(page, "scc-contributions");
      const qBytes = await rawKey(page, "scc-quarantine:scc-contributions");
      check("T04: quarantine-save failure refuses the write; main-key original bytes unchanged",
        res === "error" && afterBytes === origBytes && qBytes === null, `res=${res} bytesSame=${afterBytes === origBytes} q=${qBytes}`);
      // remove the fault: write succeeds, quarantine holds the original raw bytes
      await page.evaluate(() => { Storage.prototype.setItem = window.__origSet3; });
      const res2 = await page.evaluate((r) => window.commitStored("scc-contributions", window.contributions, (fresh, base) => window.deltaAppendContribution(fresh, base, r)), rec);
      const q2 = await rawKey(page, "scc-quarantine:scc-contributions");
      check("T04: after the fault is removed the write succeeds and the original is confirmed in quarantine",
        res2 === "ok" && q2 === origBytes, `res=${res2} quarantineMatches=${q2 === origBytes}`);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.contributions && document.querySelector("#map.leaflet-container"), { timeout: 30000 });
      const titles = (await readContrib(page)).map((e) => e.title);
      const qRaw = await rawKey(page, "scc-quarantine:scc-contributions");
      check("T04: after reload healthy data survives and the damaged record is recoverable from quarantine",
        titles.indexOf("T04 healthy") !== -1 && titles.indexOf("T04 new") !== -1 && JSON.parse(qRaw).some((e) => e.id === "not-a-number"),
        JSON.stringify(titles));
      await ctx.close();
    }
  } catch (err) {
    server.close();
    emit("FAIL", { reason: String(err && err.stack || err).split("\n")[0], checks }, "exception");
    await browser.close();
    return;
  }

  await browser.close();
  server.close();
  const failed = checks.filter((c) => !c.ok);
  emit(failed.length ? "FAIL" : "PASS", { browser: version, checks, failed: failed.length },
    failed.length ? `${failed.length}/${checks.length} failed` : `${checks.length}/${checks.length} passed`);
}

main();
