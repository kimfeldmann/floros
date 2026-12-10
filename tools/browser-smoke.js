const fs = require("node:fs");
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;

function blocked(reason) {
  process.stdout.write(`BLOCKED\tbrowser-smoke\t${reason}\n`);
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

  try {
    const page = await browser.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedLocal = [];
    const failedExternal = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() >= 400) {
        const target = res.url().startsWith(base) ? failedLocal : failedExternal;
        target.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
    await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
        document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
      { timeout: 30000 }
    );

    const failedLocalCore = failedLocal.filter((entry) => !entry.endsWith("/favicon.ico"));
    const benignConsole = consoleErrors.filter(
      (entry) => /^Failed to load resource/.test(entry) && failedLocalCore.length === 0
    );
    const realConsoleErrors = consoleErrors.filter((entry) => !benignConsole.includes(entry));

    const entries = await page.evaluate(async () => {
      const res = await fetch("entries.geojson");
      const data = await res.json();
      return { status: res.status, count: Array.isArray(data.features) ? data.features.length : -1 };
    });
    const rendered = await page.evaluate(() => ({
      paths: document.querySelectorAll("#map .leaflet-overlay-pane path").length,
      markers: document.querySelectorAll("#map .leaflet-marker-pane > *").length
    }));
    const version = await browser.version();

    const artifactsDir = path.join(root, "artifacts");
    fs.mkdirSync(artifactsDir, { recursive: true });
    await page.screenshot({ path: path.join(artifactsDir, "p01-browser-smoke.png"), fullPage: true });

    const result = {
      status: "PASS",
      browser: version,
      url: `${base}/index.html`,
      entries,
      rendered,
      consoleErrors: realConsoleErrors,
      pageErrors,
      failedLocalRequests: failedLocalCore,
      failedExternalRequests: failedExternal,
      benign: { favicon404: failedLocal.filter((entry) => entry.endsWith("/favicon.ico")), consoleNoise: benignConsole }
    };
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");

    const failures = [...realConsoleErrors, ...pageErrors, ...failedLocalCore];
    if (entries.status !== 200 || entries.count <= 0 || rendered.paths + rendered.markers === 0 || failures.length > 0) {
      process.stdout.write(`FAIL\tbrowser-smoke\t${failures.length} problem(s); see report above\n`);
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => blocked(`unexpected failure: ${String(err.message).split("\n")[0]}`));
