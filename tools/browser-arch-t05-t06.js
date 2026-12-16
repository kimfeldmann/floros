// ARCH-04 / ARCH-05 — T05, T06 (TZ Floros_Architecture_CODE v1.0).
// Public export must contain published records only, with an explicit field
// allowlist and spreadsheet-safe CSV; legacy ambiguous reactions must survive
// in an explicit, validator-stable representation. Synthetic data only,
// isolated browser profiles, local static server. Exit: 3 BLOCKED, 1 FAIL, 0 PASS.
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3, FAIL_EXIT = 1;
function emit(status, result, line) {
  result.tool = "browser-arch-t05-t06";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-arch-t05-t06\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

async function mkPage(browser, base, onNewDoc) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("dialog", (d) => d.accept());
  if (onNewDoc) await page.evaluateOnNewDocument(onNewDoc);
  await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  await page.waitForFunction(
    () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
          document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 });
  return page;
}
// capture downloads instead of writing files
async function captureDownloads(page) {
  await page.evaluate(() => {
    window.__dl = [];
    window.downloadFile = function (name, text, mime) { window.__dl.push({ name, text, mime }); };
  });
}
const downloads = (page) => page.evaluate(() => window.__dl);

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

  const draftSeed = () => {
    if (localStorage.getItem("__t05seeded")) return;
    localStorage.setItem("__t05seeded", "1");
    localStorage.setItem("scc-contributions", JSON.stringify([
      { id: 1760000000021, local: true, title: "T05 LOCAL DRAFT MUST NOT EXPORT", coords: [[59.44, 24.75]], type: "pin",
        kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "secret draft desc",
        tags: [], climate: "c", when: "", email: "draft-only@example.ee", comments: [] }
    ]));
  };

  try {
    /* ============ T05 — clean profile vs profile with a local draft ============ */
    {
      const clean = await mkPage(browser, base);
      const dirty = await mkPage(browser, base, draftSeed);

      for (const page of [clean, dirty]) {
        await captureDownloads(page);
        await page.evaluate(() => { window.renderIndex(); window.setView("index"); });
        await page.evaluate(() => { document.querySelector('[data-act="geojson"][data-d="all"]').click(); });
        await new Promise((r) => setTimeout(r, 300));
        await page.evaluate(() => { document.querySelector('[data-act="csv"][data-d="all"]').click(); });
        await new Promise((r) => setTimeout(r, 300));
      }
      const dlClean = await downloads(clean);
      const dlDirty = await downloads(dirty);
      const gjClean = dlClean.find((d) => d.name.endsWith(".geojson"));
      const gjDirty = dlDirty.find((d) => d.name.endsWith(".geojson"));
      const csvClean = dlClean.find((d) => d.name.endsWith(".csv"));
      const csvDirty = dlDirty.find((d) => d.name.endsWith(".csv"));
      check("T05: GeoJSON export identical in clean profile and profile with a local draft",
        !!gjClean && !!gjDirty && gjClean.text === gjDirty.text,
        `clean=${gjClean && gjClean.text.length}B dirty=${gjDirty && gjDirty.text.length}B equal=${gjClean && gjDirty && gjClean.text === gjDirty.text}`);
      check("T05: CSV export identical in clean profile and profile with a local draft",
        !!csvClean && !!csvDirty && csvClean.text === csvDirty.text);
      check("T05: local draft (title/contact) absent from both public formats",
        !!gjDirty && !!csvDirty && !gjDirty.text.includes("T05 LOCAL DRAFT") && !gjDirty.text.includes("draft-only@example.ee") &&
        !csvDirty.text.includes("T05 LOCAL DRAFT") && !csvDirty.text.includes("draft-only@example.ee"));
      const props = gjDirty ? JSON.parse(gjDirty.text).features.flatMap((f) => Object.keys(f.properties)) : [];
      const uniq = [...new Set(props)].sort();
      const allowed = ["category", "climate", "date", "desc", "district", "group", "id", "kind", "moved", "seed", "status", "tags", "title", "when"];
      check("T05: public GeoJSON uses an explicit field allowlist (no email/local/pending/comments)",
        uniq.every((k) => allowed.includes(k)) && !gjDirty.text.includes("email"),
        `fields=${JSON.stringify(uniq)}`);

      // per-district export also published-only
      await captureDownloads(dirty);
      await dirty.evaluate(() => {
        const b = document.querySelector('[data-act="geojson"]:not([data-d="all"]):not([data-d="outside"])');
        if (b) b.click();
      });
      await new Promise((r) => setTimeout(r, 300));
      const dlDistrict = await downloads(dirty);
      check("T05: per-district GeoJSON excludes the local draft",
        dlDistrict.length > 0 && !dlDistrict[0].text.includes("T05 LOCAL DRAFT"),
        `districtFile=${dlDistrict[0] && dlDistrict[0].name}`);

      // CSV text safety: synthetic published entry with separators/quotes/newline/formula prefix
      const csv = await dirty.evaluate(() => {
        window.SEEDS = [{
          id: 999001, type: "pin", kind: "proposal", category: "green", status: 0, date: "2026-01-01",
          title: 'Quote " comma, newline\nand =formula', desc: "-dash and @at", coords: [[59.44, 24.75]], tags: [], local: false
        }];
        return window.districtDownloads(window.publishedEntries()).csv;
      });
      check("T05: CSV quotes separators/quotes/newlines and neutralises formula-leading cells",
        csv.includes('999001') && csv.includes('"Quote "" comma, newline\nand =formula"') && csv.includes("'-dash and @at"),
        csv.slice(csv.indexOf("999001"), csv.indexOf("999001") + 120));
      await clean.close(); await dirty.close();
    }

    /* ============ T06 — legacy reaction migration contract ============ */
    {
      const seed = () => {
        if (localStorage.getItem("__t06seeded")) return;
        localStorage.setItem("__t06seeded", "1");
        localStorage.setItem("scc-contributions", JSON.stringify([
          { id: 101, local: true, title: "T06 local draft sharing published id 101", coords: [[59.44, 24.75]], type: "pin",
            kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "d", tags: [], climate: "c", when: "", email: "", comments: [] }
        ]));
        localStorage.setItem("scc-watchlist", JSON.stringify([101, 102, "seed:103"]));   // 101 ambiguous (draft+published), 102 published-only
        localStorage.setItem("scc-votes", JSON.stringify({ "101": "up", "105": "down" })); // 101 ambiguous, 105 published-only
      };
      const page = await mkPage(browser, base, seed);
      const w1 = await page.evaluate(() => window.watchlist.slice().sort());
      const v1 = await page.evaluate(() => JSON.stringify(window.localVotes));
      check("T06: ambiguous legacy id 101 kept as explicit 'ambiguous:101', never assigned to a card",
        w1.includes("ambiguous:101") && w1.includes("seed:102") && w1.includes("seed:103") &&
        !w1.includes("101") && v1.includes("ambiguous:101") && v1.includes("seed:105"),
        `watch=${JSON.stringify(w1)} votes=${v1}`);
      const res = await page.evaluate(() =>
        window.commitStored("scc-watchlist", window.watchlist, (fresh, base) => window.deltaToggleWatch(fresh, base, "seed:104")));
      check("T06: independent watch write succeeds", res === "ok", `res=${res}`);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.watchlist && document.querySelector("#map.leaflet-container"), { timeout: 30000 });
      const w2 = await page.evaluate(() => window.watchlist.slice().sort());
      check("T06: after write + reload the ambiguous record survives and unambiguous ones keep their links",
        w2.includes("ambiguous:101") && w2.includes("seed:102") && w2.includes("seed:103") && w2.includes("seed:104"),
        `watch=${JSON.stringify(w2)}`);
      const stable = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("scc-watchlist")).every((x) => window.isWatchId(x)));
      const rawStored = await page.evaluate(() => localStorage.getItem("scc-watchlist"));
      check("T06: stored watchlist is validator-stable (passes isWatchId on every reload)",
        stable === true, rawStored);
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
