# Floros

A single-file static map site (Tallinn). The production site is `index.html` +
`entries.geojson` + vendored `leaflet.js` / `leaflet.css` — no build step, no
frameworks, no CDNs. Everything below is dev-only tooling and never ships to
the site.

## Dev commands

| Command | What it does |
|---|---|
| `npm run validate` | Checks `entries.geojson` with `validate-entries.js` (same check CI runs on `main`). |
| `npm test` | Runs the dev test suite (`node:test`): ledger validity, site-asset contract, local server, P01 baseline guard. No browser needed. |
| `npm run serve` | Serves the repo at http://127.0.0.1:8080/ (`PORT` env to change). |
| `npm run test:browser` | Browser smoke check (T00 baseline) in headless Chromium via puppeteer. Requires `npm install` first. Writes a screenshot to `artifacts/`. |
| `npm run test:browser:r02` | R02 persistence scenarios in headless Chromium: durable save + read-back, reload survival, malformed-record recovery, cross-tab `storage` event. |

## Browser checks and BLOCKED

`npm run test:browser` needs a real browser. If puppeteer or Chromium is
missing, the script prints `BLOCKED` with the reason and exits with code 3 —
it never skips silently. In GitHub Actions (`.github/workflows/check.yml`)
the `browser-smoke` job installs puppeteer, which downloads a supported
Chromium, and runs the same check; the job fails if the browser cannot run.

## Files added by P01 (dev-only)

- `package.json` — npm scripts and the single dev dependency (puppeteer).
- `tools/serve.js` — zero-dependency local static server.
- `tools/browser-smoke.js` — headless-browser smoke check with explicit BLOCKED handling.
- `test/` — `node:test` suites; `test/fixtures/p01-baseline-sha256.json` records the
  SHA-256 of the four production files so any unintended change fails loudly.
- `.github/workflows/check.yml` — adds `test` and `browser-smoke` jobs next to the existing validator.
