#!/usr/bin/env node
// Smoke check for the DEPLOYED site, not for the repo's tree.
//
// Why this exists: the deploy step minifies what it serves, and the repo's bundle stays readable so the guards and the
// landing preps can read it. That means every guard in tests/ tests code the user never receives. This script is the one
// check that runs against the bytes actually served: it boots the deployed page, plays a row, switches the language and
// filters a list, and fails loudly if any of those is broken.
//
// Cheap enough for every deploy: one browser, one page, no fixture server, about 20 seconds.
//
//   node scripts/smoke-deployed.cjs                       # https://vp-player.pages.dev/
//   node scripts/smoke-deployed.cjs http://127.0.0.1:8080 # any other base URL, for trying the check itself
const fs = require('node:fs');
const { chromium } = require('playwright');
// The browser to drive: this box has Chrome at /usr/bin/google-chrome, CI images have Playwright's own. VP_CHROME
// overrides both, so the deploy job can point it at whatever the runner installed.
const EXEC = process.env.VP_CHROME || '/usr/bin/google-chrome';

const BASE = (process.argv[2] || 'https://vp-player.pages.dev/').replace(/\/?$/, '/');
const T = { boot: 30000, step: 15000 };
const results = [];
let failed = 0;

function pass(name, detail) { results.push('PASS ' + name + (detail ? ' - ' + detail : '')); }
function fail(name, detail) { failed++; results.push('FAIL ' + name + (detail ? ' - ' + detail : '')); }

(async () => {
  const launch = { headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] };
  if (fs.existsSync(EXEC)) launch.executablePath = EXEC;
  const browser = await chromium.launch(launch);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  });
  // A library to play and filter. Written before the app boots, the way a returning visitor's device already has one.
  await context.addInitScript(() => {
    try {
      if (sessionStorage.getItem('vp-smoke-seeded')) return;
      sessionStorage.setItem('vp-smoke-seeded', '1');
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      const rows = [];
      for (let i = 0; i < 8; i++) {
        rows.push({ id: ('smoke' + i.toString(36)).padEnd(11, 'x').slice(0, 11), title: (i % 2 ? 'Smoke alpha ' : 'Smoke bravo ') + i, dur: 30 + i });
      }
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String((e && e.message) || e).slice(0, 200)));

  const started = Date.now();
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: T.boot });
  } catch (e) {
    fail('the deployed page loads', BASE + ' - ' + ((e && e.message) || e).split('\n')[0]);
    return;
  }
  try {
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: T.boot });
    pass('boot completes', Math.round((Date.now() - started) / 100) / 10 + ' s to the app being ready');
  } catch (e) {
    fail('boot completes', 'the app never set __vpMainOk325 within ' + T.boot + ' ms - the deployed bundle is broken');
  }

  // 1. a library row plays
  try {
    await page.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await page.waitForTimeout(500);
    const rows = await page.evaluate(() => document.querySelectorAll('#queueList li .lib-open').length);
    if (rows < 4) throw new Error('the library drew ' + rows + ' rows from the seeded store, so nothing can be played');
    const state = await page.evaluate(() => {
      const b = document.querySelectorAll('#queueList li .lib-open')[1];
      b.click();
      return { id: b.closest('li').getAttribute('data-vid') };
    });
    await page.waitForFunction((id) => {
      const cur = document.querySelector('#queueList li.is-current');
      return cur && cur.getAttribute('data-vid') === id;
    }, state.id, { timeout: T.step });
    pass('a library row plays', 'the pressed row is marked current and the player took it');
  } catch (e) {
    fail('a library row plays', ((e && e.message) || e).split('\n')[0]);
  }

  // 2. the language toggle still switches
  try {
    const before = await page.evaluate(() => document.documentElement.lang || '');
    await page.locator('#langBtn').click({ timeout: T.step });
    await page.waitForFunction((b) => (document.documentElement.lang || '') !== b, before, { timeout: T.step });
    const after = await page.evaluate(() => document.documentElement.lang || '');
    const row = await page.evaluate(() => (document.querySelector('#queueList li .lib-open') || {}).textContent || '');
    pass('the language toggle switches', JSON.stringify(before) + ' -> ' + JSON.stringify(after) + ', first row reads ' + JSON.stringify(row.slice(0, 40)));
  } catch (e) {
    fail('the language toggle switches', ((e && e.message) || e).split('\n')[0]);
  }

  // 2b. the language pack the page names is the one it loaded
  //
  // The deploy splits the Hindi and Gujarati strings into their own files and names them in meta tags (vp-lang-hi,
  // vp-lang-gu) with vp-lang-split as the switch. A page that toggles to Hindi while the pack is missing, 404ing or
  // stale still shows English rows, and the toggle step above passes because the toggle itself flipped. This check reads
  // the meta, fetches the file it names, and requires the page to have actually loaded that file.
  try {
    const pack = await page.evaluate(async () => {
      const split = document.querySelector('meta[name="vp-lang-split"]');
      const meta = document.querySelector('meta[name="vp-lang-hi"]');
      if (!meta) return { split: !!split, name: null };
      const url = new URL(meta.getAttribute('content'), location.href).href;
      const res = await fetch(url, { cache: 'reload' });
      const text = res.ok ? await res.text() : '';
      const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => new URL(s.src, location.href).href);
      return { split: !!split, name: meta.getAttribute('content'), url, status: res.status, bytes: text.length,
        hindi: /[\u0900-\u097F]/.test(text), inPage: scripts.indexOf(url) >= 0 };
    });
    if (!pack.split) throw new Error('the page carries no vp-lang-split meta, so the split pack is not what this page does');
    if (!pack.name) throw new Error('the page carries no vp-lang-hi meta, so nothing names the Hindi pack');
    if (!pack.status || pack.status !== 200) throw new Error('the pack the page names, ' + pack.name + ', answered ' + pack.status);
    if (!pack.bytes) throw new Error('the pack ' + pack.name + ' is empty');
    if (!pack.hindi) throw new Error('the pack ' + pack.name + ' carries no Devanagari, so it is not the Hindi pack');
    if (!pack.inPage) throw new Error('the page names ' + pack.name + ' but never loads it, so Hindi rows are English rows');
    pass('the named language pack loads', pack.name + ' - ' + pack.status + ', ' + pack.bytes + ' bytes, Devanagari present, and the page loads that URL');
  } catch (e) {
    fail('the named language pack loads', ((e && e.message) || e).split('\n')[0]);
  }

  // 3. a library list filters
  try {
    const all = await page.evaluate(() => document.querySelectorAll('#queueList li').length);
    await page.evaluate(() => {
      const el = document.getElementById('libSearch');
      el.value = 'bravo';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(700);
    const shown = await page.evaluate(() => Array.from(document.querySelectorAll('#queueList li'))
      .filter((li) => !li.hidden && li.getBoundingClientRect().width > 0).length);
    if (!(shown < all)) throw new Error('the search showed ' + shown + ' of ' + all + ' rows, so nothing was filtered');
    pass('a library list filters', shown + ' of ' + all + ' rows shown for "bravo"');
  } catch (e) {
    fail('a library list filters', ((e && e.message) || e).split('\n')[0]);
  }

  // 4. a blocked language pack leaves a whole English page and a line that retries
  try {
    // A fresh context: the pack is fetched once per browser cache, so a context that already has it would pass for free.
    const packCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
    });
    // A returning visitor whose stored language is Hindi, written before the app boots.
    await packCtx.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
      } catch (e) {}
    });
    let blocked = 0;
    await packCtx.route(/\/lang-[a-z]{2}\.[0-9a-f]+\.js$/, (route) => { blocked++; route.abort(); });
    const packPage = await packCtx.newPage();
    await packPage.goto(BASE, { waitUntil: 'domcontentloaded', timeout: T.boot });
    try {
      await packPage.waitForFunction(() => document.querySelector('[id^="langPackFail"]') !== null, null, { timeout: T.step });
    } catch (e) {
      throw new Error('the page never said the language pack did not load - a visitor whose pack is blocked is left to work it out');
    }
    const pack = await packPage.evaluate(() => {
      const dev = /[\u0900-\u097F]/;
      const line = document.querySelector('[id^="langPackFail"]');
      const retry = document.querySelector('[id^="langPackRetry"]');
      let hindi = 0, mixed = 0;
      const samples = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('pre, code, script, style')) continue;
        if (line && (el === line || line.contains(el))) continue;
        // The chips that offer Hindi name the language in Hindi, whatever language the page is in.
        if (el.closest('#langBtn, #langOfferHi, .lang-offer-btns')) continue;
        const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(' ').trim();
        if (!own) continue;
        const hasDev = dev.test(own), hasLat = /[A-Za-z]{2,}/.test(own);
        if (hasDev) hindi++;
        if (hasDev && hasLat) mixed++;
        if (hasDev && samples.length < 3) samples.push(own.slice(0, 40));
      }
      return { lang: document.documentElement.lang, line: !!line, retry: !!retry, hindi, mixed, samples };
    });
    if (!blocked) throw new Error('the page never asked for a language pack, so nothing was blocked - the deploy does not split languages any more');
    if (pack.lang !== 'en') throw new Error('the document says ' + pack.lang + ' when the pack did not load');
    if (!pack.line) throw new Error('the page never said the language pack did not load');
    if (!pack.retry) throw new Error('the line that says the pack did not load offers no retry');
    if (pack.hindi) throw new Error(pack.hindi + ' Hindi element(s) outside the language chip on an English page: ' + pack.samples.join(' | '));
    if (pack.mixed) throw new Error(pack.mixed + ' mixed element(s) on an English page: ' + pack.samples.join(' | '));
    pass('a blocked language pack leaves an English page', 'pack blocked ' + blocked + ', lang ' + pack.lang + ', line with a retry, 0 Hindi and 0 mixed elements');
    await packCtx.close();
  } catch (e) {
    fail('a blocked language pack leaves an English page', ((e && e.message) || e).split('\n')[0]);
  }

  // 5. nothing threw while all of that ran
  if (pageErrors.length) fail('the page throws nothing', pageErrors.slice(0, 3).join(' | '));
  else pass('the page throws nothing');

  await browser.close();
})().catch((e) => {
  fail('the smoke check itself', String((e && e.stack) || e).split('\n').slice(0, 2).join(' '));
}).finally(() => {
  for (const line of results) console.log(line);
  console.log(failed ? 'SMOKE FAILED: ' + failed + ' check(s) against ' + BASE : 'SMOKE OK against ' + BASE);
  process.exitCode = failed ? 1 : 0;
});
