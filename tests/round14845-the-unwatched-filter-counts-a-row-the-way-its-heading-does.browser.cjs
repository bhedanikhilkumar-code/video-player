// GUARD-BUDGET: 90 s - one boot and one chip press on this box at 2026-12-27 04:4x.
// Round 14845 (lane queue): Watch later's Only unwatched filter counts a row the same way its heading does.
//
// Measured on the tip (2026-12-27, app-1.BUNDLE): four rows in Watch later, two of them marked watched (the row's own
// done flag), no history entries. The heading read "Watch later2 unwatched ... (4)", and turning Only unwatched on left
// all four rows on screen: the heading counts a row's own watched mark, the filter only looked for a watched history
// entry (findIn(lib.hist, r.id)), and Favourites' filter has counted both since round 219 - so the two numbers on one
// card disagree and the filter keeps showing videos the card itself says are watched.
//
// The guard turns the card's own chip on and compares the rows it shows with the number its heading states.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/gatedeps/node_modules/playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();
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
  try {
    const p = await br.newPage({ viewport: { width: 1280, height: 1400 } }); p.setDefaultTimeout(30000);
    const rows = (n, doneUpTo) => Array.from({ length: n }, (_, i) => ({ id: 'aaaaaaaaa0' + i, url: 'https://e.org/v' + i + '.mp4', title: 'V' + i, dur: 30, p: 40, t: 12, d: 30, n: 'V' + i, done: i < doneUpTo }));
    const state = () => p.evaluate(() => {
      const l = document.getElementById('laterList');
      let n = l && l.previousElementSibling, head = '';
      for (let i = 0; i < 4 && n; i++) { if (/unwatched/i.test(n.textContent || '')) { head = (n.textContent || '').replace(/\s+/g, ' ').trim(); break; } n = n.previousElementSibling; }
      const m = /(\d+) unwatched/.exec(head);
      return { head, stated: m ? Number(m[1]) : null, shown: l ? l.querySelectorAll('li.lib-item').length : null };
    });

    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((rows) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: rows, hist: [] }));
    }, rows(4, 2));
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(1400);

    const before = await state();
    assert.equal(before.stated, 2, 'the heading states two unwatched rows: ' + JSON.stringify(before));
    assert.equal(before.shown, 4, 'and the card shows all four with no filter: ' + JSON.stringify(before));

    const pressed = await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (!b) return null; b.click(); return (b.textContent || '').trim(); });
    assert.match(String(pressed), /Only unwatched: on/, 'the chip is on: ' + pressed);
    await p.waitForTimeout(900);

    const after = await state();
    assert.equal(after.shown, after.stated, 'the filter shows exactly the rows the heading calls unwatched: ' + JSON.stringify(after));
    console.log('ok - heading ' + JSON.stringify(after.head) + ' rows ' + after.shown);
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
