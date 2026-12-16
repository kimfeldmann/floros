// ARCH-08 / T10 — integration on the final (module-extracted) structure:
// valid ledger + local draft -> map -> public export -> review package ->
// reload -> deep link; plus static boot from a NESTED relative path.
// Synthetic draft only, isolated profile/copy. Exit: 3 BLOCKED, 1 FAIL, 0 PASS.
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3, FAIL_EXIT = 1;
function emit(status, result, line) {
  result.tool = "browser-arch-t10";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-arch-t10\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

async function ready(page) {
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
  await page.waitForFunction(
    () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
          document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 });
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
    /* ---- T10: full pass on one candidate (extracted modules loaded) ---- */
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    page.on("dialog", (d) => d.accept());
    await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await ready(page);
    check("T10: modules loaded as plain scripts (contract + store globals present)",
      await page.evaluate(() => !!window.FlorosContract && !!window.FlorosStore && typeof window.parseLedgerFeature === "function" && typeof window.commitStored === "function"));

    // submit a synthetic local draft through the real form
    await page.evaluate(() => {
      if (document.getElementById("addwrap").style.display === "none") document.getElementById("addBtn").click();
      document.getElementById("tool-pin").click();
    });
    await page.evaluate(() => { window.map.fire("click", { latlng: window.L.latLng(59.44, 24.75) }); });
    await page.waitForFunction(() => !document.getElementById("finishBtn").disabled, { timeout: 5000 });
    await page.evaluate(() => document.getElementById("finishBtn").click());
    await page.waitForSelector("#draftform", { visible: true, timeout: 5000 });
    await page.type("#f-title", "T10 integration draft");
    await page.type("#f-climate", "Synthetic climate line.");
    await page.type("#f-desc", "Synthetic description.");
    await page.type("#f-email", "t10-synthetic@example.ee");
    await page.evaluate(() => { window.__pkg = null; window.openReceipt = function (s, b) { window.__pkg = { s, b }; }; });
    await page.evaluate(() => document.getElementById("submitBtn").click());
    await new Promise((r) => setTimeout(r, 900));
    const draftId = await page.evaluate(() => window.contributions.filter((c) => c.title === "T10 integration draft")[0].id);
    check("T10: draft committed and drawn", !!draftId, `id=${draftId}`);

    // export must exclude the draft; review package must be buildable from the card
    await page.evaluate(() => { window.__dl = []; window.downloadFile = (n, t) => window.__dl.push({ n, t }); window.renderIndex(); window.setView("index"); });
    await page.evaluate(() => document.querySelector('[data-act="geojson"][data-d="all"]').click());
    await new Promise((r) => setTimeout(r, 300));
    const gj = await page.evaluate(() => window.__dl[0] && window.__dl[0].t);
    check("T10: public export on final structure excludes the local draft",
      !!gj && !gj.includes("T10 integration draft") && JSON.parse(gj).features.length === (await page.evaluate(() => window.SEEDS.length)));

    await page.evaluate((id) => {
      window.__pkg2 = null;
      window.openEmailPanel = function (s, b) { window.__pkg2 = { s, b }; };
      window.entryLayers["local:" + id].openPopup();
    }, draftId);
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => { const b = document.querySelector("#sub-mail"); if (b) b.click(); });
    await new Promise((r) => setTimeout(r, 500));
    const p1 = await page.evaluate(() => window.__pkg);
    const p2 = await page.evaluate(() => window.__pkg2);
    check("T10: review package identical between submit and card repeat-send",
      !!p1 && !!p2 && p1.b === p2.b && p2.b.includes("CONTACT EMAIL: t10-synthetic@example.ee"),
      `first=${p1 && p1.b.length}B repeat=${p2 && p2.b.length}B`);

    // reload + deep link to the local draft (no published collision)
    await page.goto(`${base}/index.html#e/${draftId}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await ready(page);
    await new Promise((r) => setTimeout(r, 1500));
    const st = await page.evaluate(() => ({
      hash: location.hash,
      popup: window.map._popup && window.map._popup.getContent ? (window.map._popup.getContent().querySelector(".pop-title") || {}).textContent : null
    }));
    check("T10: after reload the deep link opens the draft's card and keeps the URL",
      st.hash === "#e/" + draftId && st.popup === "T10 integration draft", JSON.stringify(st));
    await page.close();

    /* ---- T10: static boot from a NESTED relative path (isolated copy) ---- */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "floros-t10-nested-"));
    const sub = path.join(tmp, "deep", "nested");
    fs.mkdirSync(path.join(sub, "js"), { recursive: true });
    for (const f of ["index.html", "leaflet.js", "leaflet.css", "entries.geojson"]) fs.copyFileSync(path.join(root, f), path.join(sub, f));
    for (const f of ["floros-contract.js", "floros-store.js"]) fs.copyFileSync(path.join(root, "js", f), path.join(sub, "js", f));
    const server2 = createStaticServer(tmp);
    await new Promise((res, rej) => { server2.once("error", rej); server2.listen(0, "127.0.0.1", res); });
    const base2 = `http://127.0.0.1:${server2.address().port}`;
    const page2 = await browser.newPage();
    page2.on("dialog", (d) => d.accept());
    await page2.goto(`${base2}/deep/nested/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await ready(page2);
    const nested = await page2.evaluate(() => ({
      layers: Object.keys(window.entryLayers).length,
      contract: !!window.FlorosContract,
      store: !!window.FlorosStore
    }));
    check("T10: app boots from a nested relative path (map drawn, modules loaded)",
      nested.layers > 0 && nested.contract && nested.store, JSON.stringify(nested));
    await page2.close();
    server2.close();
    fs.rmSync(tmp, { recursive: true, force: true });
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
