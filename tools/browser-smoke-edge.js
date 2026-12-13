// T09 edge harness (P01-02): proves the smoke's benign exception is bound to
// the favicon itself, not to the generic "Failed to load resource" prefix.
// Scenario A: only favicon.ico returns 404 -> smoke classification is PASS.
// Scenario B: favicon.ico 404 AND leaflet.js aborted WITHOUT an HTTP response
// (net::ERR_FAILED) -> must be FAIL with the leaflet failure visible; the
// favicon 404 must still not count as a failure.
// Controlled responses are injected via puppeteer request interception on the
// local test server only; the real tree is never modified.
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;
const FAIL_EXIT = 1;

function emit(status, result, line) {
  result.status = status;
  result.tool = "browser-smoke-edge";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-smoke-edge\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

// Same classification as tools/browser-smoke.js (favicon-scoped benign rule).
function classify({ consoleErrors, pageErrors, responses }) {
  const base = responses.base;
  const failedLocal = [];
  const failedExternal = [];
  const allowedFavicon = [];
  for (const res of responses.list) {
    if (res.status >= 400) {
      const allowed =
        res.status === 404 && res.url.startsWith(base) &&
        new URL(res.url).pathname === "/favicon.ico";
      const entry = `${res.status} ${res.url}` + (allowed ? " (allowed favicon 404)" : "");
      (res.url.startsWith(base) ? failedLocal : failedExternal).push(entry);
      if (allowed) allowedFavicon.push(entry);
    }
  }
  const badLocal = failedLocal.filter((e) => !e.includes("(allowed favicon 404)"));
  const benignConsole =
    badLocal.length === 0 && failedExternal.length === 0 && pageErrors.length === 0 && allowedFavicon.length > 0
      ? consoleErrors.filter((m) => /^Failed to load resource/.test(m.text) && /favicon\.ico/.test(m.url))
      : [];
  const realConsoleErrors = consoleErrors.filter((m) => !benignConsole.includes(m));
  const failures = [];
  failures.push(...realConsoleErrors.map((m) => `console: ${m.text}`));
  failures.push(...pageErrors.map((m) => `pageerror: ${m}`));
  failures.push(...badLocal.map((m) => `local request failed: ${m}`));
  failures.push(...failedExternal.map((m) => `external request failed: ${m}`));
  return { failures, benignConsole, allowedFavicon, badLocal, failedExternal };
}

async function launchBrowser(puppeteer) {
  return puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] });
}

async function runScenario(puppeteer, base, mode) {
  // fresh browser per scenario: Chromium fetches the favicon only on a browser's
  // first page load, and each scenario must observe its own favicon 404
  const browser = await launchBrowser(puppeteer);
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const responses = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const loc = msg.location();
      consoleErrors.push({ text: msg.text(), url: loc && loc.url ? loc.url : "" });
    }
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("response", (res) => responses.push({ status: res.status(), url: res.url() }));
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const u = new URL(req.url());
    if (u.pathname === "/favicon.ico") {
      req.respond({ status: 404, contentType: "text/plain", body: "no favicon" }); // exact 404, as allowed
    } else if (mode === "abort-leaflet" && u.pathname === "/leaflet.js") {
      req.abort("failed"); // NO HTTP response: net::ERR_FAILED
    } else {
      req.continue();
    }
  });
  await page.goto(`${base}/index.html`, { waitUntil: "load", timeout: 60000 });
  // in scenario B leaflet.js is aborted on purpose: the map cannot render, and
  // that IS the failure — so map readiness is best-effort here
  await page.waitForSelector("#map.leaflet-container", { timeout: 30000 }).catch(() => {});
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
      document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
    { timeout: 30000 }
  ).catch(() => {});
  await new Promise((r) => setTimeout(r, 2500)); // favicon request arrives after load
  await page.close();
  await ctx.close();
  await browser.close().catch(() => {});
  return classify({ consoleErrors, pageErrors, responses: { list: responses, base } });
}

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
  let version;
  try {
    const probe = await launchBrowser(puppeteer);
    version = await probe.version();
    await probe.close();
  } catch (err) {
    server.close();
    emit("BLOCKED", { reason: `Chromium could not be launched: ${String(err.message).split("\n")[0]}` }, "no chromium");
    return;
  }

  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? null : String(detail) });

  try {
    const a = await runScenario(puppeteer, base, "favicon-only");
    check("T09 edge A: favicon 404 alone is PASS (benign console scoped to favicon)",
      a.failures.length === 0 && a.allowedFavicon.length === 1 && a.benignConsole.length >= 1 &&
        a.benignConsole.every((m) => /favicon\.ico/.test(m.url)),
      JSON.stringify(a));

    const b = await runScenario(puppeteer, base, "abort-leaflet");
    const leafletVisible = b.failures.some((f) => /leaflet\.js/.test(f) || /ERR_/.test(f));
    const faviconStillAllowed = b.allowedFavicon.length === 1 && b.badLocal.every((e) => !/favicon/.test(e));
    check("T09 edge B: favicon 404 + leaflet.js failure WITHOUT HTTP response is FAIL, leaflet error visible, favicon not blamed",
      b.failures.length > 0 && leafletVisible && faviconStillAllowed,
      JSON.stringify(b));

    const failed = checks.filter((c) => !c.ok);
    emit(failed.length ? "FAIL" : "PASS", { browser: version, checks },
      failed.length ? failed.map((c) => c.name).join(" | ") : `${checks.length}/${checks.length} checks passed`);
  } catch (err) {
    const message = String(err && err.message || err).split("\n")[0];
    emit("FAIL", { browser: version, checks, error: message }, message);
  } finally {
    server.close();
  }
}

main().catch((err) => {
  emit("BLOCKED", { reason: `environment failure before browser start: ${String(err && err.message || err).split("\n")[0]}` }, "env failure");
});
