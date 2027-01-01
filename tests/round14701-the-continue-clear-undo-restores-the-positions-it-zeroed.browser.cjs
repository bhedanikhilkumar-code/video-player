// GUARD-BUDGET: 120 s - two page loads and one reload. Measured 18 s on an idle box, and on a loaded one it went past
// the 45 s it used to declare, which made a landing refuse the round over a hole it never had (2027-01-01).
// Round 14701 (lane queue): "Clear all" on Continue watching says the undo restored the positions, and it does not.
//
// Measured on the tip (2026-12-27, app-1.85549c875b.js): four half-watched rows (t=12 of dur=30). Clicking "Clear all"
// on the Continue watching card zeroed every t and the card emptied - correct, and the toast offered Undo. Clicking that
// Undo said "All positions restored" while every row still read t=0 and the card stayed empty, before and after a reload.
// The stored positions were destroyed and the sentence said they were back.
//
// The guard reads the card and the store: after the clear the card is empty and the positions are zero; after the undo
// the same four rows are on the card again with their positions back. A fix that only re-renders, or that says nothing,
// cannot pass the second half.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  // Round 17143 (w14): the guard asks its own box for playwright first and only then the package the caller names. The
  // two /tmp paths of other lanes used to be here, so a rebuilt box died on the require and the landing called the
  // guard red over a library it never had - a missing library says nothing about the app. Missing is a skip now.
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) { try { return require(t); } catch (e) {} }
  console.error('skip: playwright is not installed on this box and VP_PLAYWRIGHT names nothing usable');
  process.exit(2);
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
    const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      const rows = [1, 2, 3, 4].map((i) => ({ id: 'aaaaaaaaa0' + i, url: 'https://e.org/v' + i + '.mp4', title: 'V' + i, dur: 30, p: 40, t: 12, d: 30, n: 'V' + i }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows }));
    });
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(900);

    const read = () => p.evaluate(() => {
      const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const c = document.getElementById('continueList');
      return { rows: c ? c.querySelectorAll('li').length : null, t: (l.hist || []).map((h) => h.t), toast: (document.getElementById('vpToast') || {}).textContent || '' };
    });

    const before = await read();
    assert.equal(before.rows, 4, 'the card starts with the four half-watched rows: ' + JSON.stringify(before));

    await p.evaluate(() => document.getElementById('contClearBtn').click());
    await p.waitForTimeout(800);
    const cleared = await read();
    assert.equal(cleared.rows, 0, 'clearing empties the card: ' + JSON.stringify(cleared));
    // Round 16848 (w31) makes a cleared row lose its saved second rather than hold a zero, so both shapes mean
    // "from the beginning". The rows themselves must still be there, which the assertion above holds.
    assert.ok(cleared.t.every((v) => v === 0 || v === undefined), 'clearing drops or zeroes the saved positions: ' + JSON.stringify(cleared.t));
    assert.match(cleared.toast, /Continue watching cleared/, 'the clear says what it did: ' + JSON.stringify(cleared.toast));

    await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const b = t && [...t.querySelectorAll('button')].find((x) => /undo/i.test(x.textContent));
      if (b) b.click();
    });
    await p.waitForTimeout(900);
    const undone = await read();
    assert.deepEqual(undone.t, [12, 12, 12, 12], 'the undo puts every saved position back: ' + JSON.stringify(undone.t));
    assert.equal(undone.rows, 4, 'and the four rows are on the card again: ' + JSON.stringify(undone));

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(900);
    const afterReload = await read();
    assert.equal(afterReload.rows, 4, 'the restored rows are still there after a reload: ' + JSON.stringify(afterReload));
    console.log('ok - positions', JSON.stringify(undone.t), 'rows', undone.rows, 'after reload', afterReload.rows);
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
