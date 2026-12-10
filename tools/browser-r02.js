const fs = require("node:fs");
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;

function blocked(reason) {
  process.stdout.write(`BLOCKED\tbrowser-r02\t${reason}\n`);
  process.exit(BLOCKED_EXIT);
}

async function main() {
  let puppeteer;
  try {
    puppeteer = require("puppeteer");
  } catch (err) {
    blocked("puppeteer is not installed (run `npm install` first); no browser checks were executed");
  }

  const root = path.resolve(__dirname, "..");
  const server = createStaticServer(root);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });
  } catch (err) {
    server.close();
    blocked(`Chromium could not be launched: ${String(err.message).split("\n")[0]}`);
  }

  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? null : String(detail) });

  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
    await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });

    const api = await page.evaluate(() => ({
      hasLoad: typeof window.loadJSON === "function",
      hasSave: typeof window.saveJSON === "function"
    }));
    check("storage API present (loadJSON/saveJSON)", api.hasLoad && api.hasSave);

    const durable = await page.evaluate(() => {
      const circular = {};
      circular.self = circular;
      return {
        good: window.saveJSON("scc-votes", { "101": "up" }),
        readback: localStorage.getItem("scc-votes"),
        circular: window.saveJSON("scc-votes-circular-test", circular)
      };
    });
    check("saveJSON durable write returns true and read-back matches", durable.good === true && durable.readback === '{"101":"up"}', durable.readback);
    check("saveJSON refuses unserializable value (returns false)", durable.circular === false);

    await page.reload({ waitUntil: "load" });
    await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
    const persisted = await page.evaluate(() => window.localVotes["101"] || null);
    check("vote survives reload (durable across reload)", persisted === "up", persisted);

    await page.evaluate(() => {
      const valid = { id: 9001, title: "R02 valid sibling", coords: [[59.43, 24.75]], type: "pin", kind: "proposal", category: "green", status: 0 };
      localStorage.setItem("scc-contributions", JSON.stringify([{ nope: true }, valid]));
      localStorage.setItem("scc-watchlist", "{broken json");
    });
    await page.reload({ waitUntil: "load" });
    await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
    const recovery = await page.evaluate(() => ({
      contributions: window.contributions.length,
      firstTitle: window.contributions[0] && window.contributions[0].title,
      watchlist: Array.isArray(window.watchlist) ? window.watchlist.length : "not-array"
    }));
    check("malformed contribution dropped, valid sibling preserved", recovery.contributions === 1 && recovery.firstTitle === "R02 valid sibling", JSON.stringify(recovery));
    check("malformed JSON key falls back to empty watchlist", recovery.watchlist === 0, String(recovery.watchlist));

    const crossTab = await page.evaluate(() => {
      localStorage.setItem("scc-votes", '{"102":"down"}');
      window.dispatchEvent(new StorageEvent("storage", { key: "scc-votes" }));
      return window.localVotes["102"] || null;
    });
    check("storage event from another tab reloads state", crossTab === "down", crossTab);

    const rendered = await page.evaluate(() =>
      document.querySelectorAll("#map .leaflet-overlay-pane path").length +
      document.querySelectorAll("#map .leaflet-marker-pane > *").length
    );
    check("map still renders after recovery", rendered > 0, rendered);
    check("no page errors during all R02 scenarios", pageErrors.length === 0, pageErrors.join(" | "));

    const version = await browser.version();
    const artifactsDir = path.join(root, "artifacts");
    fs.mkdirSync(artifactsDir, { recursive: true });
    await page.screenshot({ path: path.join(artifactsDir, "r02-browser-scenarios.png"), fullPage: true });

    const failed = checks.filter((c) => !c.ok);
    process.stdout.write(JSON.stringify({ status: failed.length ? "FAIL" : "PASS", browser: version, url: `${base}/index.html`, checks }, null, 2) + "\n");
    if (failed.length) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => blocked(`unexpected failure: ${String(err.message).split("\n")[0]}`));
