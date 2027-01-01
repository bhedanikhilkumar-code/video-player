// GUARD-BUDGET: 180 s - five page loads and two reloads. Measured 53-69 s on an idle box, and on a loaded one it went
// past the 90 s it used to declare and the landing refused the round over a hole it never had (2027-01-01).
// Round 14729 (lane queue): the undo a reload finishes restores a store that already lost the change.
//
// Measured on the tip (2026-12-27, app-1.335972c26a.js): one half-watched row at 0:12. "Start over" zeroes the place,
// saves, and then loadVideo() saves again - and the note's undo record is written from the LAST save's pair, so its
// "before" already has the place at zero (read straight from sessionStorage: vp-undo-keep.v1 with preT [0]). The note
// still says "Still undoable after the reload", and pressing that reloaded Undo writes that zeroed store back: no write
// with 0:12 ever happens and "Position restored" never appears.
//
// The guard takes both notes through a real reload: Start over (the case with a second save behind it) and Clear all.
// After each reloaded Undo the store must hold the places again and the toast must say the app's own "Position restored";
// a reload after the undo must offer no undo chip at all, because there is nothing left to undo.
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

const ROWS = (n) => {
  const a = [];
  for (let i = 1; i <= n; i++) a.push({ id: 'aaaaaaaaa0' + i, url: 'https://e.org/v' + i + '.mp4', title: 'V' + i, dur: 30, p: 40, t: 12, d: 30, n: 'V' + i });
  return a;
};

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
  let navs = 0;
  try {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    p.on('framenavigated', (f) => { if (f === p.mainFrame()) navs++; });

    const open = async (rows) => {
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.evaluate((rows) => {
        localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows }));
      }, rows);
      await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
      await p.waitForTimeout(900);
    };
    const places = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((h) => h.t));
    const noteUp = () => p.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return !!t && t.classList.contains('show') && /Still undoable/.test(t.textContent || '');
    }, null, { timeout: 15000 }).then(() => true).catch(() => false);
    const pressUndo = async () => {
      const before = navs;
      await p.evaluate(() => {
        const t = document.getElementById('vpToast');
        const u = t && [...t.querySelectorAll('button')].find((x) => /undo/i.test(x.textContent));
        if (u) u.click();
      });
      for (let i = 0; i < 80 && navs === before; i++) await p.waitForTimeout(100);
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(1500);
    };

    // case 1: Start over - a mutation that is followed by another save (loadVideo)
    await open(ROWS(1));
    await p.evaluate(() => {
      const l = document.getElementById('continueList');
      const so = [...l.querySelectorAll('button')].find((x) => /start over/i.test(x.textContent));
      so.click();
    });
    await p.waitForTimeout(700);
    // Round 16848 (w31) changed what Start over writes: the store row loses its second instead of holding a zero (a
    // zero left the row reading 0:00 while the next open still offered the old second). Both mean "from the
    // beginning", so the guard accepts either, and the row itself must still be there.
    const startPlaces = await places();
    assert.equal(startPlaces.length, 1, 'the row survives Start over: ' + JSON.stringify(startPlaces));
    assert.ok(startPlaces[0] === 0 || startPlaces[0] === undefined, 'Start over drops or zeroes the saved second: ' + JSON.stringify(startPlaces));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    assert.ok(await noteUp(), 'the note comes back after the reload with its Undo');
    await pressUndo();
    await p.waitForFunction(() => /Position restored/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 12000 }).catch(() => {});
    const afterStart = await p.evaluate(() => ({
      t: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((h) => h.t),
      toast: (document.getElementById('vpToast') || {}).textContent || '',
    }));
    assert.deepEqual(afterStart.t, [12], 'the reloaded Undo puts the place back: ' + JSON.stringify(afterStart));
    assert.match(afterStart.toast, /Position restored/, 'and says so: ' + JSON.stringify(afterStart.toast));

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(3200);
    const offeredAgain = await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return !!t && t.classList.contains('show') && /Still undoable/.test(t.textContent || '');
    });
    assert.equal(offeredAgain, false, 'after the undo there is nothing left to undo, so no chip is offered');

    // case 2: Clear all - the same record, four rows at once
    await open(ROWS(4));
    await p.evaluate(() => document.getElementById('contClearBtn').click());
    await p.waitForTimeout(800);
    // The same change reaches Clear all: every row loses its second rather than holding a zero.
    const clearPlaces = await places();
    assert.equal(clearPlaces.length, 4, 'every row survives Clear all: ' + JSON.stringify(clearPlaces));
    assert.ok(clearPlaces.every((v) => v === 0 || v === undefined), 'Clear all drops or zeroes every saved second: ' + JSON.stringify(clearPlaces));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    assert.ok(await noteUp(), 'the clear note comes back after the reload');
    await pressUndo();
    assert.deepEqual(await places(), [12, 12, 12, 12], 'the reloaded Undo puts every place back');
    console.log('ok - start over', JSON.stringify(afterStart.t), 'clear all', JSON.stringify(await places()));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
