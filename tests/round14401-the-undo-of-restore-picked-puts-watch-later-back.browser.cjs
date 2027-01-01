// Round (lane w27), from main: the Undo of "Restore picked" has to put Watch later back the way it was.
//
// Measured on 696ab903 (app-1.ea53202361.js): 48 rows in Watch later, 3 on the Archived shelf, Pick many -> All ->
// Restore picked moves two back. The screen says "Back in Watch later (2)" and the store holds 50. Undo then says
// "Archived rows brought back" and the shelf really does come back to 3 rows - but Watch later stays at 50, so the two
// videos sit in both lists and Watch later keeps two rows it should have given up, on its own cap.
//
// The cause is the library write's merge (round 14155's fresh-write marker): the restore wrote those two rows seconds
// ago, so the undo's removal read as rows another tab had lost and was put straight back. The undo now says the removal
// is deliberate before it writes.
//
// The control matters as much as the case: without the undo, the same steps must still leave 50 in Watch later.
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
  const mk = (i, t) => ({ id: 'a' + String(i).padStart(10, '0'), title: t, dur: 300, ts: now - i * 1000 });
  const later = Array.from({ length: 48 }, (_, i) => mk(i + 1, 'Later ' + (i + 1)));
  const arch = [mk(101, 'Arch One'), mk(102, 'Arch Two'), mk(103, 'Arch Three')].map((x) => Object.assign({}, x, { archTs: now }));

  const boot = async () => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(({ arch, later }) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist: [] }));
      localStorage.setItem('vp-archive388.v1', JSON.stringify(arch));
    }, { arch, later });
    await p.goto(origin + '/?cb=w27restoreundo' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
  };
  const state = () => p.evaluate(() => {
    const rows = (id) => { const ul = document.getElementById(id); if (!ul) return -1;
      return Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty')).length; };
    let store = null;
    try { store = { later: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length,
      arch: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).length }; } catch (e) {}
    const t = document.getElementById('vpToast');
    return { shelfRows: rows('archList388'), store, toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  });
  const click = async (id) => { await p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); }, id); await p.waitForTimeout(800); };
  const restorePicked = async () => {
    await click('laterArchBtn388'); await click('archManyBtn392'); await click('archManyAll392'); await click('archManyRe392');
  };
  const rows = [];

  try {
    // 1. the control: the restore itself, no undo - two rows land in Watch later and stay there.
    await boot();
    assert.deepEqual((await state()).store, { later: 48, arch: 3 }, 'the fixture starts where it says it does');
    await restorePicked();
    let s = await state();
    assert.match(s.toast, /Back in Watch later \(2\)/, 'the screen says two rows came back: ' + s.toast);
    assert.deepEqual(s.store, { later: 50, arch: 1 }, 'and the store agrees, before any undo: ' + JSON.stringify(s.store));
    rows.push('restore picked, no undo: "Back in Watch later (2)", Watch later 50, shelf 1');

    // 2. the case: the same steps, then Undo. Both lists go back to where they were.
    await boot();
    await restorePicked();
    await p.evaluate(() => { const t = document.getElementById('vpToast'); const b = t && t.querySelector('.vp-undo'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    s = await state();
    assert.equal(s.shelfRows, 3, 'the shelf comes back to its three rows: ' + JSON.stringify(s));
    assert.deepEqual(s.store, { later: 48, arch: 3 }, 'and Watch later goes back to 48, not 50 - the row is in one list, not two: ' + JSON.stringify(s.store));

    // 3. and it is the store that says so, not the page: the same numbers after a reload.
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
    const after = await p.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const arc = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || [];
      const inLater = (lib.later || []).some((x) => x && /Arch One/.test(x.title || ''));
      return { later: (lib.later || []).length, arch: arc.length, inLater, onShelf: arc.some((x) => /Arch One/.test(x.title || '')) };
    });
    assert.deepEqual({ later: after.later, arch: after.arch }, { later: 48, arch: 3 }, 'after a reload Watch later is still 48: ' + JSON.stringify(after));
    assert.equal(after.inLater, false, 'and the undone row is not in Watch later: ' + JSON.stringify(after));
    assert.equal(after.onShelf, true, 'it is back on the shelf: ' + JSON.stringify(after));
    rows.push('restore picked then Undo: shelf 3, Watch later 48 (not 50), and after a reload the row is on the shelf only');

    console.log('PASS the undo of Restore picked puts Watch later back\n  ' + rows.join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
