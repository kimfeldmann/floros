// ARCH-06 / ARCH-07 — T07, T08 (TZ Floros_Architecture_CODE v1.0).
// Route owner: incoming hash captured before first redraw, URL written only
// on real navigation; deep links resolve published records incl. group
// members without their own layer. One review-package builder for first and
// repeat sends. Synthetic data only, isolated profiles. Exit: 3 BLOCKED, 1 FAIL, 0 PASS.
const path = require("node:path");
const fs = require("node:fs");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3, FAIL_EXIT = 1;
function emit(status, result, line) {
  result.tool = "browser-arch-t07-t08";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-arch-t07-t08\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

async function mkPage(browser, base, url, onNewDoc, intercept) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("dialog", (d) => d.accept());
  if (intercept) await page.setRequestInterception(true), page.on("request", intercept);
  if (onNewDoc) await page.evaluateOnNewDocument(onNewDoc);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  return page;
}
async function ready(page) {
  await page.waitForFunction(
    () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
          document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 });
}

// synthetic ledger with a two-member group (isolated copy served by the test)
const SYNTH_LEDGER = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", geometry: { type: "Point", coordinates: [24.75, 59.44] },
      properties: { id: 501, category: "green", kind: "proposal", status: 0, date: "2026-01-01", group: "t07grp", title: "T07 anchor member", desc: "older", tags: [] } },
    { type: "Feature", geometry: { type: "Point", coordinates: [24.75, 59.44] },
      properties: { id: 502, category: "green", kind: "proposal", status: 0, date: "2026-01-02", group: "t07grp", title: "T07 non-anchor member", desc: "newer", tags: [] } }
  ]
};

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
    /* ============ T07a — cold start with delayed ledger: hash survives until applied ============ */
    {
      let released = false;
      const intercept = (req) => {
        if (req.url().endsWith("entries.geojson") && !released) {
          setTimeout(() => { released = true; req.continue(); }, 1500);
        } else req.continue();
      };
      const page = await mkPage(browser, base, `${base}/index.html#e/102`, null, intercept);
      await new Promise((r) => setTimeout(r, 700)); // ledger still delayed
      const hashDuringDelay = await page.evaluate(() => location.hash);
      check("T07: incoming hash not clobbered by the first redraw while ledger is still loading",
        hashDuringDelay === "#e/102", `hash=${hashDuringDelay}`);
      await ready(page);
      await new Promise((r) => setTimeout(r, 1500));
      const st = await page.evaluate(() => ({
        hash: location.hash,
        popup: window.map._popup && window.map._popup.getContent
          ? (window.map._popup.getContent().querySelector(".pop-title") || {}).textContent : null
      }));
      check("T07: deep link applied after ledger load — popup for published 102, URL kept",
        st.hash === "#e/102" && !!st.popup, `hash=${st.hash} popup=${JSON.stringify(st.popup)}`);

      // search + filters must not touch the URL
      await page.type("#searchBox", "linnahall");
      await new Promise((r) => setTimeout(r, 400));
      const hashAfterSearch = await page.evaluate(() => location.hash);
      await page.evaluate(() => { window.catActive.move = false; window.redrawAll(); });
      await new Promise((r) => setTimeout(r, 300));
      const hashAfterFilter = await page.evaluate(() => location.hash);
      check("T07: search and category filter leave the URL unchanged",
        hashAfterSearch === "#e/102" && hashAfterFilter === "#e/102",
        `search=${hashAfterSearch} filter=${hashAfterFilter}`);

      // clicking a search result IS navigation: URL follows the selection
      await page.evaluate(() => { document.getElementById("searchBox").value = ""; window.searchTerm = ""; window.redrawAll(); });
      await page.type("#searchBox", "harbour");
      await new Promise((r) => setTimeout(r, 400));
      await page.evaluate(() => { const b = document.querySelector("#searchResults .list-item"); if (b) b.click(); });
      await new Promise((r) => setTimeout(r, 1400));
      const hashAfterPick = await page.evaluate(() => location.hash);
      check("T07: selecting a search result updates the URL to that entry",
        /^#e\/\d+$/.test(hashAfterPick), `hash=${hashAfterPick}`);
      await page.close();
    }

    /* ============ T07b — unknown id: map stays functional ============ */
    {
      const page = await mkPage(browser, base, `${base}/index.html#e/999999`);
      await ready(page);
      await new Promise((r) => setTimeout(r, 1500));
      const st = await page.evaluate(() => ({
        hash: location.hash,
        popupOpen: !!(window.map._popup && window.map._popup.isOpen && window.map._popup.isOpen()),
        layers: Object.keys(window.entryLayers).length
      }));
      check("T07: unknown id leaves the map working, no popup, URL untouched",
        st.hash === "#e/999999" && !st.popupOpen && st.layers > 0, JSON.stringify(st));
      await page.close();
    }

    /* ============ T07c — local/public id collision: published wins ============ */
    {
      const seed = () => {
        if (localStorage.getItem("__t07c")) return;
        localStorage.setItem("__t07c", "1");
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 103, local: true, title: "T07 LOCAL draft with id 103", coords: [[59.45, 24.76]], type: "pin",
            kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] }]));
      };
      const page = await mkPage(browser, base, `${base}/index.html#e/103`, seed);
      await ready(page);
      await new Promise((r) => setTimeout(r, 1500));
      const st = await page.evaluate(() => ({
        hash: location.hash,
        popup: window.map._popup && window.map._popup.getContent
          ? (window.map._popup.getContent().querySelector(".pop-title") || {}).textContent : null
      }));
      check("T07: id collision resolves to the PUBLISHED entry",
        st.hash === "#e/103" && !!st.popup && st.popup !== "T07 LOCAL draft with id 103",
        `hash=${st.hash} popup=${JSON.stringify(st.popup)}`);
      await page.close();
    }

    /* ============ T07d — group member without its own layer (synthetic ledger) ============ */
    {
      const intercept = (req) => {
        if (req.url().endsWith("entries.geojson")) {
          req.respond({ status: 200, contentType: "application/geo+json", body: JSON.stringify(SYNTH_LEDGER) });
        } else req.continue();
      };
      const page = await mkPage(browser, base, `${base}/index.html#e/502`, null, intercept);
      await ready(page);
      await new Promise((r) => setTimeout(r, 1500));
      const st = await page.evaluate(() => ({
        hash: location.hash,
        hasOwnLayer: !!window.entryLayers["seed:502"],
        anchorLayer: !!window.entryLayers["seed:501"],
        popup: window.map._popup && window.map._popup.getContent
          ? (window.map._popup.getContent().querySelector(".pop-title") || {}).textContent : null
      }));
      check("T07: deep link to a group member without its own layer opens that member's card",
        st.hash === "#e/502" && !st.hasOwnLayer && st.anchorLayer && st.popup === "T07 non-anchor member",
        JSON.stringify(st));
      await page.close();
    }

    /* ============ T08 — one review package for first and repeat send ============ */
    {
      const page = await mkPage(browser, base, `${base}/index.html`);
      await ready(page);
      await page.evaluate(() => {
        window.__pkgFirst = null; window.__pkgRepeat = null;
        window.openReceipt = function (s, b) { window.__pkgFirst = { s, b }; };
        window.openEmailPanel = function (s, b) { window.__pkgRepeat = { s, b }; };
      });
      // drive the real form
      await page.evaluate(() => {
        if (document.getElementById("addwrap").style.display === "none") document.getElementById("addBtn").click();
        document.getElementById("tool-pin").click();
      });
      await page.evaluate(() => { window.map.fire("click", { latlng: window.L.latLng(59.44, 24.75) }); });
      await page.waitForFunction(() => !document.getElementById("finishBtn").disabled, { timeout: 5000 });
      await page.evaluate(() => document.getElementById("finishBtn").click());
      await page.waitForSelector("#draftform", { visible: true, timeout: 5000 });
      await page.type("#f-title", "T08 review package draft");
      await page.type("#f-climate", "Synthetic climate line.");
      await page.type("#f-desc", "Synthetic description.");
      await page.type("#f-email", "t08-synthetic@example.ee");
      await page.evaluate(() => { window.draftTags = ["Shade"]; });
      await page.evaluate(() => document.getElementById("submitBtn").click());
      await new Promise((r) => setTimeout(r, 900));
      const first = await page.evaluate(() => window.__pkgFirst);
      check("T08: first submit produced a review package with contact + tags",
        !!first && first.b.includes("CONTACT EMAIL: t08-synthetic@example.ee") && first.b.includes("TAGS: Shade") && first.s === "Map submission: T08 review package draft",
        first ? first.s : "none");

      const draftId = await page.evaluate(() => window.contributions.filter((c) => c.title === "T08 review package draft")[0].id);
      await page.reload({ waitUntil: "domcontentloaded" });
      await ready(page);
      const dbg = await page.evaluate((id) => {
        window.__pkgRepeat = null;
        window.openEmailPanel = function (s, b) { window.__pkgRepeat = { s, b }; };
        const l = window.entryLayers["local:" + id] || Object.keys(window.entryLayers).map((k) => window.entryLayers[k]).filter((l2) => l2._florosEntry && l2._florosEntry.title === "T08 review package draft")[0];
        if (l) l.openPopup();
        return { id, hasLayer: !!l, contribs: window.contributions.map((c) => [c.id, c.pending]) };
      }, draftId);
      await new Promise((r) => setTimeout(r, 400));
      const btnInfo = await page.evaluate(() => {
        const b = document.querySelector("#sub-mail");
        if (b) b.click();
        return { hasBtn: !!b, popupOpen: !!(window.map._popup && window.map._popup.isOpen && window.map._popup.isOpen()) };
      });
      await new Promise((r) => setTimeout(r, 500));
      const repeat = await page.evaluate(() => window.__pkgRepeat);
      check("T08: repeat send after reload is byte-identical to the first package",
        !!repeat && !!first && repeat.s === first.s && repeat.b === first.b,
        `dbg=${JSON.stringify(dbg)} btn=${JSON.stringify(btnInfo)} first=${first && first.b.length}B repeat=${repeat && repeat.b.length}B equal=${!!repeat && !!first && repeat.b === first.b}`);
      const featJson = await page.evaluate(() => {
        const b = window.__pkgRepeat.b;
        const i = b.lastIndexOf("\n{");
        return JSON.parse(b.slice(i + 1));
      });
      check("T08: contact present in mail text but ABSENT from the public Feature",
        !!repeat && repeat.b.includes("t08-synthetic@example.ee") && !("email" in featJson.properties) && !JSON.stringify(featJson).includes("t08-synthetic@example.ee"),
        `props=${JSON.stringify(Object.keys(featJson.properties))}`);
      await page.close();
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
