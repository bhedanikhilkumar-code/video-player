// GUARD-BUDGET: 45 s - measured 14 to 28 s on this box in the lane's own runs at 2026-12-26 01:10, with a
// second browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14423 (tooling, w3-storage, from w27 kit 15): when a filter is what emptied the list, the list says so and the chip that did it is on the line.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): two saved videos, both watched. Turning "Only unwatched" on
// leaves Watch later with no rows, and its empty row reads "Everything here is watched. Turn the filter off to see the
// full list." - and the chip that says "Only unwatched: on" sits in the same list, so the way out the sentence names is
// the control the person can press.
//
// The guard reads the empty row's words and the chip's own state, so an empty list that blames the search, or a
// sentence that names a way out with nothing to press, fails here.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// A rebuilt box carries no /tmp/vbr-fast and no VP_PLAYWRIGHT, and a guard that hardcodes another lane's path dies on
// require there - the landing then stops on "guard could not run", which is not a red about the app at all. So the guard
// asks for its own playwright by name first, then the one this lane points at, and a box that has neither is a SKIP
// (exit 2), not a failure.
const playwright = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: playwright is not resolvable here - require("playwright") failed and VP_PLAYWRIGHT is unset or broken. Not a red.');
  process.exit(2);
})();
const { chromium } = playwright;

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const mk = (i, t, dur) => ({ id: 'a' + String(i).padStart(10, '0'), title: t, dur, ts: now - i * 1000 });
  const later = [mk(1, 'Foxtrot clip', 60), mk(3, 'Delta clip', 1800)];
  const hist = [mk(1, 'Foxtrot clip', 60), mk(3, 'Delta clip', 1800)].map((x) => Object.assign({}, x, { done: true }));
  const rows = [];

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(({ later, hist }) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist })); }, { later, hist });
    await p.goto(origin + '/?cb=w27filterempty' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
    const state = () => p.evaluate(() => {
      const ul = document.getElementById('laterList');
      const drawn = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length) : [];
      const empty = drawn.find((li) => li.classList.contains('lib-empty') || li.querySelector('.lib-empty'));
      const chip = document.getElementById('laterUnwBtn');
      return { rows: drawn.filter((li) => !li.querySelector('.lib-empty')).length,
        empty: empty ? (empty.textContent || '').replace(/\s+/g, ' ').trim() : '(no empty row)',
        chip: chip ? (chip.textContent || '').trim() : '(no chip)', chipShown: !!(chip && chip.getClientRects().length) };
    });
    let s = await state();
    assert.equal(s.rows, 2, 'both videos are drawn before the filter: ' + JSON.stringify(s));
    assert.equal(s.chip, 'Only unwatched: off', 'and the chip says it is off: ' + s.chip);

    await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (b) b.click(); });
    await p.waitForTimeout(1100);
    s = await state();
    assert.equal(s.rows, 0, 'the filter leaves no row: ' + JSON.stringify(s));
    assert.equal(s.empty, 'Everything here is watched. Turn the filter off to see the full list.',
      'the empty row names the filter as the reason: ' + s.empty);
    assert.equal(s.chipShown, true, 'and the chip the sentence names is on the screen: ' + JSON.stringify(s));
    assert.equal(s.chip, 'Only unwatched: on', 'reading the state that caused it: ' + s.chip);

    // and the way out works: pressing the chip the sentence names brings the rows back
    await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (b) b.click(); });
    await p.waitForTimeout(1100);
    s = await state();
    assert.equal(s.rows, 2, 'turning the chip off brings both rows back: ' + JSON.stringify(s));
    assert.equal(s.chip, 'Only unwatched: off', 'and the chip says so: ' + s.chip);
    rows.push('both watched + Only unwatched: "Everything here is watched. Turn the filter off to see the full list." with the chip reading "Only unwatched: on"; pressing it brings both rows back');

    console.log('PASS an empty list names the filter that emptied it, and the chip is the way out\n  ' + rows.join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
