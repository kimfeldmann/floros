// ARCH-01 / T01 (TZ Floros_Architecture_CODE v1.0): external text must render
// literally. Drives the real UI in Chromium against the local static server
// with a synthetic local draft whose title/category contain harmless
// markup-looking characters. No exploit payloads, no real data.
// Exit: 3 BLOCKED (no browser env), 1 FAIL, 0 PASS.
const path = require("node:path");
const { createStaticServer } = require("./serve");

const BLOCKED_EXIT = 3;
const FAIL_EXIT = 1;

function emit(status, result, line) {
  result.tool = "browser-arch-t01";
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.stdout.write(`${status}\tbrowser-arch-t01\t${line}\n`);
  if (status === "BLOCKED") process.exit(BLOCKED_EXIT);
  if (status === "FAIL") process.exitCode = FAIL_EXIT;
}

const HOSTILE_TITLE = '<b>"&\'x"</b>';   // harmless string with angle brackets, quotes, ampersand
const HOSTILE_CAT = "<i>zz-unknown</i>";   // harmless unknown-category name

async function main() {
  let puppeteer;
  try { puppeteer = require("puppeteer"); }
  catch (err) { emit("BLOCKED", { reason: "puppeteer not installed" }, "puppeteer missing"); return; }

  const root = path.resolve(__dirname, "..");
  const server = createStaticServer(root);
  await new Promise((res, rej) => { server.once("error", rej); server.listen(0, "127.0.0.1", res); });
  const base = `http://127.0.0.1:${server.address().port}`;

  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  } catch (err) {
    server.close();
    emit("BLOCKED", { reason: `Chromium launch failed: ${String(err.message).split("\n")[0]}` }, "no chromium");
    return;
  }

  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail == null ? null : String(detail) });
  const version = await browser.version();

  try {
    const seed = () => {
      localStorage.setItem("scc-contributions", JSON.stringify([
        { id: 1760000000001, local: true, title: '<b>"&\'x"</b>', coords: [[59.44, 24.75]], type: "pin",
          kind: "proposal", category: "green", status: 0, date: "2026-01-01", desc: "plain desc",
          tags: [], climate: "c", when: "", email: "", comments: [] },
        { id: 1760000000002, local: true, title: "Grouped alpha", coords: [[59.441, 24.751]], type: "pin",
          kind: "proposal", category: "green", status: 0, date: "2026-01-02", desc: "d", group: "arch-t01-grp",
          tags: [], climate: "c", when: "", email: "", comments: [] },
        { id: 1760000000003, local: true, title: "Grouped beta", coords: [[59.441, 24.751]], type: "pin",
          kind: "proposal", category: "green", status: 0, date: "2026-01-03", desc: "d", group: "arch-t01-grp",
          tags: [], climate: "c", when: "", email: "", comments: [] },
        { id: 1760000000004, local: true, title: "Odd category pin", coords: [[59.442, 24.752]], type: "pin",
          kind: "proposal", category: "<i>zz-unknown</i>", status: 0, date: "2026-01-04", desc: "d",
          tags: [], climate: "c", when: "", email: "", comments: [] }
      ]));
    };
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    page.on("dialog", (d) => d.accept());
    await page.evaluateOnNewDocument(seed);
    await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector("#map.leaflet-container", { timeout: 30000 });
    await page.waitForFunction(
      () => document.querySelectorAll("#map .leaflet-overlay-pane path").length > 0 ||
            document.querySelectorAll("#map .leaflet-marker-pane > *").length > 0,
      { timeout: 30000 }
    );

    // 1. plain tooltip: content is a DOM element, text literal, no parsed markup
    const tip = await page.evaluate(() => {
      const e = window.contributions.filter((x) => x.title === '<b>"&\'x"</b>')[0];
      const l = window.entryLayers[window.rid(e)];
      const c = l.getTooltip().getContent();
      return {
        isElement: c instanceof HTMLElement,
        text: c instanceof HTMLElement ? c.textContent : String(c),
        childElementCount: c instanceof HTMLElement ? c.querySelectorAll("*").length : -1,
        hasB: c instanceof HTMLElement ? !!c.querySelector("b") : null
      };
    });
    check("T01: plain tooltip shows title literally as text (DOM node, no parsed <b>)",
      tip.isElement && tip.text === HOSTILE_TITLE && tip.childElementCount === 0 && tip.hasB === false,
      JSON.stringify(tip));

    // 2. grouped stack tooltip: literal title + count suffix as text
    const gtip = await page.evaluate(() => {
      const st = window.placeStacks(window.allEntries()).filter((s) => s.length > 1)[0];
      const l = window.entryLayers[window.rid(st[0])];
      const c = l.getTooltip().getContent();
      return { isElement: c instanceof HTMLElement, text: c instanceof HTMLElement ? c.textContent : String(c) };
    });
    check("T01: grouped tooltip is a DOM text node with literal title + count",
      gtip.isElement && gtip.text.indexOf("Grouped alpha") === 0 && /2 .*ideas for this place/.test(gtip.text),
      JSON.stringify(gtip));

    // 3. popup card: title literal, structure unchanged (no injected element)
    const pop = await page.evaluate(() => {
      const e = window.contributions.filter((x) => x.title === '<b>"&\'x"</b>')[0];
      const node = window.popupNode(e);
      const t = node.querySelector(".pop-title");
      return { text: t.textContent, injected: node.querySelector(".pop-title b") !== null };
    });
    check("T01: popup card title literal, DOM structure unchanged",
      pop.text === HOSTILE_TITLE && pop.injected === false, JSON.stringify(pop));

    // 4. unknown-category fallback label is escaped in the card
    const cat = await page.evaluate(() => {
      const e = window.contributions.filter((x) => x.category === "<i>zz-unknown</i>")[0];
      const node = window.popupNode(e);
      const c = node.querySelector(".pop-cat");
      return { text: c.textContent, injected: node.querySelector(".pop-cat i") !== null };
    });
    check("T01: unknown-category label rendered literally (no parsed <i>)",
      cat.text === HOSTILE_CAT.toUpperCase() && cat.injected === false, JSON.stringify(cat));

    // 5. search by the hostile title finds the entry; clicking the result opens its popup
    await page.type("#searchBox", '<b>"&\'x"</b>');
    await new Promise((r) => setTimeout(r, 400));
    const found = await page.evaluate(() =>
      [...document.querySelectorAll("#searchResults .list-item .list-t")].map((n) => n.textContent));
    const clicked = await page.evaluate(() => {
      const b = [...document.querySelectorAll("#searchResults .list-item")][0];
      if (!b) return null;
      b.click();
      return true;
    });
    await new Promise((r) => setTimeout(r, 1400));
    const opened = await page.evaluate(() => {
      const p = window.map._popup;
      return p && p.getContent ? (p.getContent().querySelector(".pop-title") || {}).textContent : null;
    });
    check("T01: search finds entry by literal title and selection opens its card",
      found.some((t) => t === HOSTILE_TITLE) && clicked === true && opened === HOSTILE_TITLE,
      `found=${JSON.stringify(found)} opened=${JSON.stringify(opened)}`);

    // 6. index row category label escaped for unknown category
    const idx = await page.evaluate(() => window.indexRow(window.contributions.filter((x) => x.category === "<i>zz-unknown</i>")[0]));
    check("T01: index row category label escaped", idx.indexOf("<i>") === -1 && idx.indexOf("&lt;I&gt;") !== -1, idx.slice(0, 200));

    await page.close();
  } catch (err) {
    server.close();
    emit("FAIL", { reason: String(err && err.stack || err).split("\n")[0], checks }, "exception");
    await browser.close();
    return;
  }

  await browser.close();
  server.close();
  const failed = checks.filter((c) => !c.ok);
  emit(failed.length ? "FAIL" : "PASS",
    { browser: version, checks, failed: failed.length },
    failed.length ? `${failed.length}/${checks.length} failed` : `${checks.length}/${checks.length} passed`);
}

main();
