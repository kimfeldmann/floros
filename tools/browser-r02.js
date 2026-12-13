// R02 browser acceptance (A1-A4) — drives the REAL UI: tool buttons, map click
// event, draft form fields and the form's own submit handler; asserts on UI
// (dialogs, receipt modal, form state) and on localStorage. A4 uses two real
// pages of one browser context (same origin + storage), not a simulated
// storage event. BLOCKED (exit 3) only when no browser environment exists;
// any failed assertion with a running browser is FAIL (exit 1).
const fs = require("node:fs");
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;
const FAIL_EXIT = 1;

function emit(status, result, line) {
  result.status = status;
  result.tool = "browser-r02";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-r02\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

async function freshPage(browser, base, seedFn) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 }); // desktop layout: draft form is not drawer-dependent
  const dialogs = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  if (seedFn) await page.evaluateOnNewDocument(seedFn);
  await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
      document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 }
  );
  return { page, dialogs };
}

// Save one draft through the real form. `lat/lng` must be inside Tallinn.
async function submitDraft(page, o) {
  // open the Add panel (tool buttons live inside #addwrap), then make sure the
  // pin tool is active (setTool toggles, so only click when it is not)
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
    ["f-title", "f-climate", "f-desc", "f-email"].forEach((id) => { document.getElementById(id).value = ""; });
  });
  await page.type("#f-title", o.title);
  await page.type("#f-climate", o.climate || "Makes the street greener and cooler.");
  await page.type("#f-desc", o.desc || "A concrete local change.");
  await page.evaluate(() => document.getElementById("submitBtn").click());
  await new Promise((r) => setTimeout(r, 600)); // handler + receipt delay
}

const readContrib = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("scc-contributions") || "[]"));
const readKey = (page, key) =>
  page.evaluate((k) => localStorage.getItem(k), key);
const memContrib = (page) => page.evaluate(() => window.contributions.map((e) => ({ id: e.id, title: e.title })));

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
async function unblockSetItem(page) {
  await page.evaluate(() => {
    if (window.__origSetItem) { Storage.prototype.setItem = window.__origSetItem; window.__origSetItem = null; }
  });
}

async function main() {
  let puppeteer;
  try {
    puppeteer = require("puppeteer");
  } catch (err) {
    emit("BLOCKED", { reason: "puppeteer is not installed (run `npm install` first); no browser checks were executed" },
      "puppeteer is not installed (run `npm install` first); no browser checks were executed");
    return;
  }

  const root = path.resolve(__dirname, "..");
  const server = createStaticServer(root);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  } catch (err) {
    server.close();
    emit("BLOCKED", { reason: `Chromium could not be launched: ${String(err.message).split("\n")[0]}` },
      `Chromium could not be launched: ${String(err.message).split("\n")[0]}`);
    return;
  }

  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? null : String(detail) });
  const version = await browser.version();

  try {
    /* ---------- A1: two drafts in a row, reload, third draft, reload ---------- */
    {
      const { page } = await freshPage(browser, base);
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });

      await submitDraft(page, { title: "A1 draft one", lat: 59.437, lng: 24.754 });
      let stored = await readContrib(page);
      check("A1: first form save persists to storage", stored.length === 1 && stored[0].title === "A1 draft one",
        JSON.stringify(stored.map((e) => e.title)));

      await submitDraft(page, { title: "A1 draft two", lat: 59.440, lng: 24.760 });
      stored = await readContrib(page);
      check("A1: second consecutive form save also persists (old regression)", stored.length === 2,
        `stored=${stored.length}`);

      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      let mem = await memContrib(page);
      check("A1: both drafts survive reload", mem.length === 2 && mem[1].title === "A1 draft two", JSON.stringify(mem));

      await submitDraft(page, { title: "A1 draft three", lat: 59.433, lng: 24.748 });
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      stored = await readContrib(page);
      mem = await memContrib(page);
      check("A1: third draft after reload persists; none lost", stored.length === 3 && mem.length === 3,
        `storage=${stored.length} memory=${mem.length}`);

      // R02-06: compare against an INDEPENDENT oracle (not storage-vs-memory):
      // every field the form captured, including email/date/when/pending
      const oracle = await page.evaluate(() => {
        const stored = JSON.parse(localStorage.getItem("scc-contributions"));
        const expectedTitles = ["A1 draft one", "A1 draft two", "A1 draft three"];
        const expectedPts = [[59.437, 24.754], [59.440, 24.760], [59.433, 24.748]];
        return stored.map((rec, i) => {
          const near = Math.abs(rec.coords[0][0] - expectedPts[i][0]) < 1e-4 &&
                       Math.abs(rec.coords[0][1] - expectedPts[i][1]) < 1e-4;
          return {
            title: rec.title === expectedTitles[i],
            type: rec.type === "pin", kind: rec.kind === "proposal",
            category: rec.category === "green", status: rec.status === 0,
            pending: rec.pending === true, local: rec.local === true,
            date: typeof rec.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rec.date),
            when: typeof rec.when === "string",
            email: typeof rec.email === "string",
            climate: typeof rec.climate === "string" && rec.climate.length > 0,
            desc: typeof rec.desc === "string" && rec.desc.length > 0,
            tags: Array.isArray(rec.tags),
            coords: near,
            noUIRefs: JSON.stringify(rec).indexOf("leaflet") === -1,
            serializable: (() => { try { JSON.stringify(rec); return true; } catch (e) { return false; } })()
          };
        });
      });
      check("A1: all fields (incl. email/date/when/pending) match the independent oracle; records plain+serializable",
        oracle.length === 3 && oracle.every((f) => Object.values(f).every(Boolean)), JSON.stringify(oracle));
      await page.close();
    }

    /* ---------- A2: storage failure on submit, then retry ---------- */
    {
      const { page, dialogs } = await freshPage(browser, base);
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });

      await submitDraft(page, { title: "A2 base", lat: 59.441, lng: 24.761 });
      check("A2: base draft saved", (await readContrib(page)).length === 1);
      // close the success receipt from the base save so the failure check below
      // observes only what the failed attempt itself shows
      await page.evaluate(() => document.getElementById("modal").classList.remove("open"));

      await blockSetItem(page, ["scc-contributions"]);
      await submitDraft(page, { title: "A2 must not save", lat: 59.442, lng: 24.762 });
      let stored = await readContrib(page);
      let memLen = await page.evaluate(() => window.contributions.length);
      let formVisible = await page.evaluate(() => document.getElementById("draftform").style.display === "block");
      let receiptOpen = await page.evaluate(() => document.getElementById("modal").classList.contains("open"));
      check("A2: failed write changes neither storage nor memory",
        stored.length === 1 && memLen === 1, `storage=${stored.length} memory=${memLen}`);
      check("A2: failure alert shown, no success receipt, form still editable",
        dialogs.some((m) => /Could not save|Ei saanud/.test(m)) && !receiptOpen && formVisible,
        JSON.stringify({ dialogs, receiptOpen, formVisible }));

      // R02-06: retry the SAME failed submit — no redraw, no edits, just press submit again
      await unblockSetItem(page);
      await page.evaluate(() => document.getElementById("submitBtn").click());
      await new Promise((r) => setTimeout(r, 600));
      stored = await readContrib(page);
      check("A2: retry of the same unchanged form saves exactly one new record (no duplicates)",
        stored.length === 2 && stored.filter((e) => e.title === "A2 must not save").length === 1,
        JSON.stringify(stored.map((e) => e.title)));
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      stored = await readContrib(page);
      check("A2: result stable after reload", stored.length === 2, `storage=${stored.length}`);
      await page.close();
    }

    /* ---------- A3: legacy fixtures, id collision, reaction rollback ---------- */
    {
      const seed = () => {
        localStorage.setItem("scc-votes", JSON.stringify({ "101": "up", "1760000000001": "down", "bad": "x" }));
        localStorage.setItem("scc-comments", JSON.stringify({
          "101": [{ name: "Ann", text: "hello" }, { oops: 1 }],
          "1760000000001": [{ name: "Bo", text: "hi" }]
        }));
        localStorage.setItem("scc-watchlist", JSON.stringify([101, 1760000000001, "junk"]));
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 1760000000002, local: true, title: "legacy local draft", coords: [[59.44, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] },
          { broken: true }
        ]));
        localStorage.setItem("scc-lang", "et");
        localStorage.setItem("scc-onboarded", "1");
      };
      const { page, dialogs } = await freshPage(browser, base, seed);

      const migrated = await page.evaluate(() => ({
        votes: window.localVotes,
        comments: window.extraComments,
        watch: window.watchlist,
        contribs: window.contributions.map((c) => ({ id: c.id, title: c.title })),
        diag: window.LS_DIAG,
        lang: localStorage.getItem("scc-lang"),
        onboarded: localStorage.getItem("scc-onboarded")
      }));
      check("A3: legacy votes migrated to namespaced keys, invalid dropped",
        migrated.votes["seed:101"] === "up" && migrated.votes["local:1760000000001"] === "down" && !("bad" in migrated.votes) && !("101" in migrated.votes),
        JSON.stringify(migrated.votes));
      check("A3: healthy legacy comment kept, malformed one dropped; lists kept",
        (migrated.comments["seed:101"] || []).length === 1 && (migrated.comments["local:1760000000001"] || []).length === 1,
        JSON.stringify(migrated.comments));
      check("A3: legacy watchlist migrated, junk dropped",
        JSON.stringify(migrated.watch) === JSON.stringify(["seed:101", "local:1760000000001"]), JSON.stringify(migrated.watch));
      check("A3: valid legacy contribution kept, malformed dropped",
        migrated.contribs.length === 1 && migrated.contribs[0].title === "legacy local draft", JSON.stringify(migrated.contribs));
      check("A3: plain-string legacy keys (scc-lang, scc-onboarded) untouched",
        migrated.lang === "et" && migrated.onboarded === "1");
      check("A3: diagnostics recorded for dropped data",
        Object.keys(migrated.diag || {}).length > 0, JSON.stringify(migrated.diag));

      // Real UI reaction on the published seed entry 101 (id collision with a local id namespace)
      await page.evaluate(() => window.flyToEntry(window.allEntries().filter((e) => e.id === 101)[0]));
      await new Promise((r) => setTimeout(r, 1200));
      await page.waitForSelector("#disagree-btn", { timeout: 10000 });
      await page.evaluate(() => document.getElementById("disagree-btn").click());
      await new Promise((r) => setTimeout(r, 300));
      let votes = await page.evaluate(() => JSON.parse(localStorage.getItem("scc-votes")));
      check("A3: vote on published entry stored under seed:101; local reaction not mixed in",
        votes["seed:101"] === "down" && votes["local:1760000000001"] === "down" && !("101" in votes),
        JSON.stringify(votes));

      // Failed vote change down->up must preserve the previous state exactly
      await blockSetItem(page, ["scc-votes"]);
      await page.evaluate(() => document.getElementById("agree-btn").click());
      await new Promise((r) => setTimeout(r, 300));
      let memVote = await page.evaluate(() => window.localVotes["seed:101"]);
      votes = await page.evaluate(() => JSON.parse(localStorage.getItem("scc-votes")));
      check("A3: failed down->up write keeps previous vote in memory and storage",
        memVote === "down" && votes["seed:101"] === "down" && dialogs.some((m) => /Could not save|Ei saanud/.test(m)),
        `memory=${memVote} storage=${votes["seed:101"]} dialogs=${JSON.stringify(dialogs)}`);
      await unblockSetItem(page);
      await page.evaluate(() => document.getElementById("agree-btn").click());
      await new Promise((r) => setTimeout(r, 300));
      votes = await page.evaluate(() => JSON.parse(localStorage.getItem("scc-votes")));
      memVote = await page.evaluate(() => window.localVotes["seed:101"]);
      check("A3: retry after unblock stores up exactly once",
        votes["seed:101"] === "up" && memVote === "up", JSON.stringify(votes));

      // round-trip: reload keeps migrated data stable
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      const after = await page.evaluate(() => ({
        votes: window.localVotes, watch: window.watchlist,
        contribs: window.contributions.length, lang: localStorage.getItem("scc-lang")
      }));
      check("A3: migrated data identical after reload (round-trip)",
        after.votes["seed:101"] === "up" && after.votes["local:1760000000001"] === "down" &&
        JSON.stringify(after.watch) === JSON.stringify(["seed:101", "local:1760000000001"]) &&
        after.contribs === 1 && after.lang === "et", JSON.stringify(after));
      await page.close();
    }

    /* ---------- A4: two real pages, one browser context, stale second tab ---------- */
    {
      const ctx = await browser.createBrowserContext();
      const p1 = await ctx.newPage();
      await p1.setViewport({ width: 1280, height: 900 });
      const d1 = []; p1.on("dialog", (d) => { d1.push(d.message()); d.accept(); });
      const p2 = await ctx.newPage();
      await p2.setViewport({ width: 1280, height: 900 });
      const d2 = []; p2.on("dialog", (d) => { d2.push(d.message()); d.accept(); });
      for (const p of [p1, p2]) {
        await p.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
        await p.waitForSelector("#map.leaflet-container", { timeout: 30000 });
        await p.waitForFunction(
          () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
                document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
          { timeout: 30000 });
      }
      await p1.evaluate(() => localStorage.clear());
      await p1.reload({ waitUntil: "load" });
      await p1.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      await p2.reload({ waitUntil: "load" });
      await p2.waitForSelector("#map.leaflet-container", { timeout: 30000 });

      // Tab 2 is left with the stale in-memory snapshot: neutralize its
      // storage-event reload BEFORE tab 1 writes, so the write does NOT rely
      // on a timely storage event (the audit's requirement).
      await p2.evaluate(() => { window.reloadLocalState = function () {}; });
      const stale = await p2.evaluate(() => window.contributions.length);
      // Condition 2 acceptance check: trace that the whole write (fresh read,
      // setItem, read-back confirm) happens while the key lock is held.
      await p1.evaluate(() => {
        window.__inLock = false;
        window.__lockTrace = [];
        const origReq = navigator.locks.request.bind(navigator.locks);
        navigator.locks.request = function (name, cb) {
          return origReq(name, function (lock) {
            window.__inLock = true;
            window.__lockTrace.push(["lock-held", name, true]);
            try { return cb ? cb(lock) : undefined; }
            finally { window.__inLock = false; window.__lockTrace.push(["lock-held", name, false]); }
          });
        };
        const origSet = Storage.prototype.setItem, origGet = Storage.prototype.getItem;
        Storage.prototype.setItem = function (k, v) {
          window.__lockTrace.push(["setItem", k, window.__inLock === true]);
          return origSet.call(this, k, v);
        };
        Storage.prototype.getItem = function (k) {
          window.__lockTrace.push(["getItem", k, window.__inLock === true]);
          return origGet.call(this, k);
        };
      });
      // Tab 1 saves a draft.
      await submitDraft(p1, { title: "A4 from tab one", lat: 59.445, lng: 24.765 });
      const lockTrace = await p1.evaluate(() => window.__lockTrace.filter((t) => t[1] === "scc-contributions"));
      const writes = lockTrace.filter((t) => t[0] === "setItem");
      const readsInside = lockTrace.filter((t) => t[0] === "getItem" && t[2] === true);
      check("R02-02: write AND read-back confirmation happen inside the key lock",
        writes.length > 0 && writes.every((t) => t[2] === true) && readsInside.length > 0,
        JSON.stringify(lockTrace));
      // Tab 2 saves an independent draft.
      await submitDraft(p2, { title: "A4 from tab two", lat: 59.446, lng: 24.766 });

      const stored = await p1.evaluate(() => JSON.parse(localStorage.getItem("scc-contributions") || "[]"));
      const titles = stored.map((e) => e.title).sort();
      check("A4: stale tab does not erase the other tab's independent write",
        titles.join("|") === "A4 from tab one|A4 from tab two", `staleLen=${stale} titles=${titles.join("|")}`);

      await p1.reload({ waitUntil: "load" });
      await p2.reload({ waitUntil: "load" });
      for (const p of [p1, p2]) await p.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      const m1 = await memContrib(p1);
      const m2 = await memContrib(p2);
      check("A4: after reload BOTH pages show BOTH records",
        m1.length === 2 && m2.length === 2, `tab1=${m1.length} tab2=${m2.length}`);
      await ctx.close();
    }

    /* ---------- A4 fallback (owner condition 3): navigator.locks stubbed out ---------- */
    {
      const stubLocks = () => {
        Object.defineProperty(Navigator.prototype, "locks", { get: function () { return undefined; }, configurable: true });
      };
      const ctx = await browser.createBrowserContext();
      const mk = async () => {
        const p = await ctx.newPage();
        await p.setViewport({ width: 1280, height: 900 });
        await p.evaluateOnNewDocument(stubLocks);
        const dialogs = [];
        p.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
        await p.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
        await p.waitForSelector("#map.leaflet-container", { timeout: 30000 });
        await p.waitForFunction(
          () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
                document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
          { timeout: 30000 });
        return { p, dialogs };
      };
      const t1 = await mk();
      const t2 = await mk();
      check("A4-fallback: locks stubbed -> hasLocks() is false in the page",
        (await t1.p.evaluate(() => window.hasLocks())) === false &&
        (await t2.p.evaluate(() => window.hasLocks())) === false);

      await t1.p.evaluate(() => localStorage.clear());
      await t1.p.reload({ waitUntil: "load" });
      await t1.p.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      await t2.p.reload({ waitUntil: "load" });
      await t2.p.waitForSelector("#map.leaflet-container", { timeout: 30000 });
      await t2.p.evaluate(() => { window.reloadLocalState = function () {}; }); // stale snapshot

      // (a) independent records from both tabs survive (merge by identity)
      await submitDraft(t1.p, { title: "A4fb tab one", lat: 59.447, lng: 24.767 });
      await submitDraft(t2.p, { title: "A4fb tab two", lat: 59.448, lng: 24.768 });
      let titles = (await readContrib(t1.p)).map((e) => e.title).sort();
      check("A4-fallback (a): two tabs' independent drafts both survive",
        titles.join("|") === "A4fb tab one|A4fb tab two", titles.join("|"));

      // (b) same-record conflict is refused with the alert, nothing overwritten
      await t1.p.evaluate(() => window.flyToEntry(window.allEntries().filter((e) => e.id === 101)[0]));
      await new Promise((r) => setTimeout(r, 1200));
      await t1.p.waitForSelector("#agree-btn", { timeout: 10000 });
      await t1.p.evaluate(() => document.getElementById("agree-btn").click());
      await new Promise((r) => setTimeout(r, 400));
      let votes = await t1.p.evaluate(() => JSON.parse(localStorage.getItem("scc-votes")));
      check("A4-fallback: tab 1 vote stored", votes["seed:101"] === "up", JSON.stringify(votes));

      await t2.p.evaluate(() => window.flyToEntry(window.allEntries().filter((e) => e.id === 101)[0]));
      await new Promise((r) => setTimeout(r, 1200));
      await t2.p.waitForSelector("#disagree-btn", { timeout: 10000 });
      await t2.p.evaluate(() => document.getElementById("disagree-btn").click());
      await new Promise((r) => setTimeout(r, 400));
      votes = await t2.p.evaluate(() => JSON.parse(localStorage.getItem("scc-votes")));
      const memT2 = await t2.p.evaluate(() => window.localVotes["seed:101"] || null);
      check("A4-fallback (b): same-key conflict refused — alert shown, stored value kept, memory unchanged",
        votes["seed:101"] === "up" && memT2 === null &&
        t2.dialogs.some((m) => /Another tab changed|Teine vahekaart/.test(m)),
        `storage=${votes["seed:101"]} mem=${memT2} dialogs=${JSON.stringify(t2.dialogs)}`);
      await ctx.close();
    }

    /* ---------- API sanity ---------- */
    {
      const { page } = await freshPage(browser, base);
      const api = await page.evaluate(() => {
        const circular = {}; circular.self = circular;
        return {
          hasLoad: typeof window.loadJSON === "function",
          hasSave: typeof window.saveJSON === "function",
          good: window.saveJSON("scc-votes", { "seed:101": "up" }),
          readback: localStorage.getItem("scc-votes"),
          circular: window.saveJSON("scc-votes-circular-test", circular)
        };
      });
      check("storage API present; saveJSON confirms a real write; refuses circular",
        api.hasLoad && api.hasSave && api.good === true && api.readback === '{"seed:101":"up"}' && api.circular === false,
        JSON.stringify(api));
      await page.close();
    }

    const artifactsDir = path.join(root, "artifacts");
    fs.mkdirSync(artifactsDir, { recursive: true });
    const shot = await browser.newPage();
    await shot.setViewport({ width: 1280, height: 900 });
    await shot.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
    await shot.waitForSelector("#map.leaflet-container", { timeout: 30000 });
    await shot.screenshot({ path: path.join(artifactsDir, "r02-browser-scenarios.png"), fullPage: true });
    await shot.close();

    const failed = checks.filter((c) => !c.ok);
    emit(failed.length ? "FAIL" : "PASS", {
      browser: version,
      url: `${base}/index.html`,
      checks
    }, failed.length ? failed.map((c) => c.name).join(" | ") : `${checks.length}/${checks.length} checks passed`);
  } catch (err) {
    const message = String(err && err.message || err).split("\n")[0];
    emit("FAIL", { browser: version, url: base, error: message, checks },
      message);
  } finally {
    await browser.close().catch(() => {});
    server.close();
  }
}

main().catch((err) => {
  emit("BLOCKED", { reason: `environment failure before browser start: ${String(err && err.message || err).split("\n")[0]}` },
    `environment failure before browser start: ${String(err && err.message || err).split("\n")[0]}`);
});
