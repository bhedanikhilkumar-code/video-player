// GUARD-BUDGET: 35 s - measured 14 to 28 s on this box in the lane's own runs at 2026-12-26 01:10, with a
// second browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14423 (tooling, w3-storage, from w27 kit 15): the library search and Watch later's sort work together, and the count stays true while they do.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): six saved videos seeded in reverse alphabetical order. Typing a
// word that matches all six keeps the stored order and says "Showing 6 of 6"; pressing Sort A to Z while the box holds
// the word reorders the list A to Z and leaves that count alone; pressing Sort by length reorders it shortest first.
//
// The guard reads the order the rows are drawn in and the summary's own words, so a search that quietly stops sorting
// (or a sort that rewrites the count) fails here.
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
  const later = [mk(1, 'Foxtrot clip', 60), mk(2, 'Echo clip', 300), mk(3, 'Delta clip', 1800), mk(4, 'Charlie clip', 600), mk(5, 'Bravo clip', 120), mk(6, 'Alpha clip', 900)];
  const rows = [];

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((later) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist: [] })); }, later);
    await p.goto(origin + '/?cb=w27searchsort' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
    const state = () => p.evaluate(() => {
      const ul = document.getElementById('laterList');
      const order = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty'))
        .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().split(' ')[0]) : [];
      const msg = document.getElementById('libSearchMsg');
      return { order, summary: msg ? (msg.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    let s = await state();
    assert.deepEqual(s.order, ['Foxtrot', 'Echo', 'Delta', 'Charlie', 'Bravo', 'Alpha'], 'the seeded order is the stored order: ' + JSON.stringify(s.order));

    await p.evaluate(() => { const s = document.getElementById('libSearch'); s.value = 'clip'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(1000);
    s = await state();
    assert.match(s.summary, /^Showing 6 of 6/, 'a word that matches all six says so: ' + s.summary);
    assert.deepEqual(s.order, ['Foxtrot', 'Echo', 'Delta', 'Charlie', 'Bravo', 'Alpha'], 'and does not reorder the list: ' + JSON.stringify(s.order));

    await p.evaluate(() => { const b = document.getElementById('laterSortAzBtn'); if (b) b.click(); });
    await p.waitForTimeout(1000);
    s = await state();
    assert.deepEqual(s.order, ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'], 'Sort A to Z works while the box holds a word: ' + JSON.stringify(s.order));
    assert.match(s.summary, /^Showing 6 of 6/, 'and the count is the same after the sort: ' + s.summary);

    await p.evaluate(() => { const b = document.getElementById('laterSortLenBtn'); if (b) b.click(); });
    await p.waitForTimeout(1000);
    s = await state();
    assert.deepEqual(s.order, ['Foxtrot', 'Bravo', 'Echo', 'Charlie', 'Alpha', 'Delta'], 'Sort by length works there too: ' + JSON.stringify(s.order));
    assert.match(s.summary, /^Showing 6 of 6/, 'and the count still holds: ' + s.summary);
    rows.push('"clip" (6 of 6) then A to Z then length: the order follows the sort and the count stays 6 of 6');

    console.log('PASS a search and a sort work together, and the count survives both\n  ' + rows.join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
