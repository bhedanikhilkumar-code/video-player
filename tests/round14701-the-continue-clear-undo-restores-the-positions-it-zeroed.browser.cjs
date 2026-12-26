// GUARD-BUDGET: 45 s - two page loads and one reload on this box in the lane's own runs at 2026-12-27 01:2x.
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
    assert.deepEqual(cleared.t, [0, 0, 0, 0], 'clearing zeroes the saved positions: ' + JSON.stringify(cleared.t));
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
