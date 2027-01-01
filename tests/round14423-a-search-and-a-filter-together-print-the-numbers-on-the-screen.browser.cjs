// GUARD-BUDGET: 45 s - measured 14 to 28 s on this box in the lane's own runs at 2026-12-26 01:10, with a
// second browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14423 (tooling, w3-storage, from w27 kit 15): with a search and a row filter both on, the summary's numbers are the ones on the screen.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): six saved videos, three of them watched, one search word that
// matches all six. With "Only unwatched" on, Watch later draws its three unwatched rows and History draws the three
// watched ones - six videos are still on the screen, and the summary reads "Showing 6 of 6 videos · Watch later 3 · History 3".
// Narrowed to Watch later, it reads "Showing 3 of 3 videos · Watch later 3": the three the filter left, and nothing claimed
// that is not drawn.
//
// The guard counts the rows each list actually draws and compares that with the two numbers the line prints.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
/* Kit (downloader, from main 2027-01-01): this guard named another lane's playwright path
   (/tmp/vbr-fast/node_modules/playwright), so on any box that did not have that directory it died at require with
   "Cannot find module '/tmp/vbr-fast/node_modules/playwright'" before a single assertion ran. Measured on a rebuilt box at
   2026-01-01 00:36 IST: EXIT 1 and no assertion printed - and the gate refuses a guard that could not run, so a landing was
   blocked by a directory that was never this lane's. The guard now asks its own tree first, then the env var, and when there
   is no browser library at all it says so and exits 2 (skipped): a missing library is the box, and a skip is not a pass. */
function vpChromiumKit() {
  var paths = ['playwright', process.env.VP_PLAYWRIGHT], tried = [];
  for (var i = 0; i < paths.length; i++) {
    var p = paths[i];
    if (!p || tried.indexOf(p) >= 0) continue;
    tried.push(p);
    try { return require(p).chromium; } catch (e) {}
  }
  console.log('SKIPPED: no playwright on this box (tried ' + tried.join(', ') + ') - a missing browser library is the box, not the round');
  process.exit(2);
}
const chromium = vpChromiumKit();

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
  // the three with an odd index are watched: Echo, Charlie, Alpha
  const hist = [2, 4, 6].map((i) => Object.assign({}, later[i - 1], { done: true }));
  const rows = [];

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(({ later, hist }) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist })); }, { later, hist });
    await p.goto(origin + '/?cb=w27filtersearch' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
    const state = () => p.evaluate(() => {
      // History draws a day header as its own row (round 5628), so a header is not a video.
      const drawn = (id) => { const ul = document.getElementById(id); if (!ul) return 0;
        return Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length
          && !li.querySelector('.lib-empty') && !li.classList.contains('hist-day')).length; };
      const msg = document.getElementById('libSearchMsg');
      return { later: drawn('laterList'), hist: drawn('histList'), summary: msg ? (msg.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    await p.evaluate(() => { const s = document.getElementById('libSearch'); s.value = 'clip'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (b) b.click(); });
    await p.waitForTimeout(1100);
    let s = await state();
    assert.equal(s.later, 3, 'the filter leaves three rows in Watch later: ' + JSON.stringify(s));
    assert.equal(s.hist, 3, 'and History still draws its three: ' + JSON.stringify(s));
    assert.equal(s.summary, 'Showing 6 of 6 videos · Watch later 3 · History 3', 'the line counts the six videos that are on the screen, and each list its own: ' + s.summary);

    // narrowed to Watch later: the first number is what that list drew, not the whole library
    await p.evaluate(() => { const btns = Array.from(document.querySelectorAll('#libScope button, #libScope [role="radio"]'));
      const b = btns.find((x) => /Watch later/i.test(x.textContent || '')); if (b) b.click(); });
    await p.waitForTimeout(1100);
    s = await state();
    assert.equal(s.later, 3, 'Watch later still draws three: ' + JSON.stringify(s));
    assert.equal(s.summary, 'Showing 3 of 3 videos · Watch later 3', 'and the line says three of three, with no list it is not showing: ' + s.summary);
    rows.push('"clip" + Only unwatched: 6 of 6 · Watch later 3 · History 3, then scoped to Watch later 3 of 3');

    console.log('PASS a search and a row filter together print the numbers the screen holds\n  ' + rows.join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
