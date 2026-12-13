const fs = require("node:fs");
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;
const FAIL_EXIT = 1;

// One result, three consistent views: machine-readable JSON, a summary line,
// and the exit code. BLOCKED is reserved for a missing environment (no
// puppeteer, no launchable Chromium, server cannot start); once the browser
// is running, every failure is a real FAIL.
function emit(status, result, line) {
  result.status = status;
  result.tool = "browser-smoke";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-smoke\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

function blocked(reason) {
  emit("BLOCKED", { reason }, reason);
}

async function main() {
  let puppeteer;
  try {
    puppeteer = require("puppeteer");
  } catch (err) {
    blocked("puppeteer is not installed (run `npm install` first); no browser checks were executed");
  }

  // FLOROS_SMOKE_ROOT lets the negative harness point the smoke at an
  // isolated broken copy of the site without touching the real tree.
  const root = process.env.FLOROS_SMOKE_ROOT || path.resolve(__dirname, "..");
  const repoDir = path.resolve(__dirname, "..");
  const server = createStaticServer(root);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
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

  const failures = [];
  try {
    const page = await browser.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedLocal = [];
    const failedExternal = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        // keep the source URL: "Failed to load resource" text does not carry it,
        // and only the favicon's own message may be treated as benign
        const loc = msg.location();
        consoleErrors.push({ text: msg.text(), url: loc && loc.url ? loc.url : "" });
      }
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() >= 400) {
        // Only an exact local favicon 404 is allowed; any other HTTP failure,
        // on any path (favicon included), counts against the smoke.
        const allowed =
          res.status() === 404 && res.url().startsWith(base) &&
          new URL(res.url()).pathname === "/favicon.ico";
        const entry = `${res.status()} ${res.url()}` + (allowed ? " (allowed favicon 404)" : "");
        (res.url().startsWith(base) ? failedLocal : failedExternal).push(entry);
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

    const badLocal = failedLocal.filter((e) => !e.includes("(allowed favicon 404)"));
    const allowedFavicon = failedLocal.filter((e) => e.includes("(allowed favicon 404)"));
    // "Failed to load resource" console noise is benign ONLY when it names the
    // favicon request itself and the sole failure is the allowed favicon 404.
    // A resource that fails WITHOUT an HTTP response (net::ERR_*) never appears
    // in failedLocal/failedExternal, so it must stay visible here — the benign
    // exception is bound to the favicon, not to the generic message prefix.
    const benignConsole =
      badLocal.length === 0 && failedExternal.length === 0 && pageErrors.length === 0 && allowedFavicon.length > 0
        ? consoleErrors.filter((m) => /^Failed to load resource/.test(m.text) && /favicon\.ico/.test(m.url))
        : [];
    const realConsoleErrors = consoleErrors.filter((m) => !benignConsole.includes(m));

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

    const artifactsDir = path.join(repoDir, "artifacts");
    fs.mkdirSync(artifactsDir, { recursive: true });
    await page.screenshot({ path: path.join(artifactsDir, "p01-browser-smoke.png"), fullPage: true });

    if (entries.status !== 200) failures.push(`entries.geojson returned HTTP ${entries.status}`);
    if (entries.count <= 0) failures.push("no entries parsed from entries.geojson");
    if (rendered.paths + rendered.markers === 0) failures.push("map rendered no paths or markers");
    failures.push(...realConsoleErrors.map((m) => `console: ${m.text}`));
    failures.push(...pageErrors.map((m) => `pageerror: ${m}`));
    failures.push(...badLocal.map((m) => `local request failed: ${m}`));
    failures.push(...failedExternal.map((m) => `external request failed: ${m}`));

    emit(failures.length ? "FAIL" : "PASS", {
      browser: version,
      url: `${base}/index.html`,
      entries,
      rendered,
      consoleErrors: realConsoleErrors.map((m) => m.text),
      pageErrors,
      failedLocalRequests: failedLocal,
      failedExternalRequests: failedExternal,
      benign: { favicon404: allowedFavicon, consoleNoise: benignConsole.map((m) => m.text) },
      failures
    }, failures.length ? failures.join(" | ") : "ok");
  } catch (err) {
    // The browser is running, so this is a genuine smoke failure (e.g. the
    // map never appeared because a required resource is missing), not a
    // missing environment.
    const message = String(err && err.message || err).split("\n")[0];
    let version = null;
    try { version = await browser.version(); } catch (e) {}
    emit("FAIL", { browser: version, url: base, error: message, failures: [message] },
      message);
  } finally {
    await browser.close().catch(() => {});
    server.close();
  }
}

main().catch((err) => {
  // Only reached before the browser started (e.g. server listen failure):
  // that is an environment problem.
  blocked(`environment failure before browser start: ${String(err && err.message || err).split("\n")[0]}`);
});
