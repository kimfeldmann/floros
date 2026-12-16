// Negative smoke harness (P01-02): runs tools/browser-smoke.js against an
// isolated copy of the site with a required resource (leaflet.css) missing,
// and requires a single consistent FAIL from the smoke: JSON "status": "FAIL",
// a "FAIL\tbrowser-smoke\t..." summary line, exit code 1, and no
// "status": "PASS" anywhere in the output. The harness itself exits 0 only
// when the smoke behaved that way; 3 (BLOCKED) when no browser env exists.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const BLOCKED_EXIT = 3;

function emit(status, result, line) {
  result.status = status;
  result.tool = "browser-smoke-negative";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-smoke-negative\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = 1;
}

function main() {
  try {
    require.resolve("puppeteer");
  } catch (err) {
    emit("BLOCKED", { reason: "puppeteer is not installed (run `npm install` first)" },
      "puppeteer is not installed (run `npm install` first)");
    return;
  }

  const repoDir = path.resolve(__dirname, "..");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "floros-smoke-negative-"));
  // Isolated site copy WITHOUT the required leaflet.css. All other required
  // resources (incl. the js/ modules) must be present for the negative check.
  for (const f of ["index.html", "entries.geojson", "leaflet.js"]) {
    fs.copyFileSync(path.join(repoDir, f), path.join(tmp, f));
  }
  fs.mkdirSync(path.join(tmp, "js"), { recursive: true });
  for (const f of fs.readdirSync(path.join(repoDir, "js"))) {
    fs.copyFileSync(path.join(repoDir, "js", f), path.join(tmp, "js", f));
  }

  const smoke = path.join(__dirname, "browser-smoke.js");
  const run = spawnSync(process.execPath, [smoke], {
    env: { ...process.env, FLOROS_SMOKE_ROOT: tmp },
    encoding: "utf8",
    timeout: 120000
  });

  const out = (run.stdout || "") + (run.stderr || "");
  const checks = [
    { name: "smoke exit code is 1", ok: run.status === 1, detail: String(run.status) },
    { name: "JSON contains \"status\": \"FAIL\"", ok: /"status":\s*"FAIL"/.test(run.stdout || ""), detail: null },
    { name: "summary line starts with FAIL", ok: /^FAIL\tbrowser-smoke\t/m.test(run.stdout || ""), detail: null },
    { name: "no \"status\": \"PASS\" in output", ok: !/"status":\s*"PASS"/.test(run.stdout || ""), detail: null },
    { name: "missing leaflet.css reported as failed local request", ok: /404 .*leaflet\.css/.test(out), detail: null }
  ];
  const failed = checks.filter((c) => !c.ok);
  fs.rmSync(tmp, { recursive: true, force: true });

  emit(failed.length ? "FAIL" : "PASS", {
    checks,
    smokeExitCode: run.status,
    smokeOutputTail: out.split("\n").slice(-12).join("\n")
  }, failed.length ? failed.map((c) => c.name).join(" | ") : "negative smoke correctly reports FAIL (exit 1)");
}

main();
