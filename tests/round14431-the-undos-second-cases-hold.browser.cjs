// Round 14431 (w9-notes): the Undo's second cases, pinned.
//
// The first case - one Undo puts the rows back where they were - is round 14401's guard. These are the cases around it,
// measured by hand before this guard existed (probe /tmp/undoA.cjs, /tmp/undoD.cjs, /tmp/undoE.cjs) and all true:
//   A. the same rows restored and undone twice in a row: 48/3 -> 50/1 -> 48/3 -> 50/1 -> 48/3, no duplicate ids in the
//      store, and after a reload the shelf holds all three and Watch later 48.
//   B. two rows move under one Undo, and the sentence names the two ("Back in Watch later (2)").
//   C. when the Undo window closes the app adds the reason if - and only if - a row really stayed. At the cap of 50,
//      three shelf rows move two and leave "Arch Three" behind, so "Some stayed archived - Watch later is full (50
//      videos)" is true there. With room (40 in Watch later) all three move, the shelf is empty, and no extra sentence
//      appears. Both directions are asserted, so a fix that simply drops the sentence fails here as surely as one that
//      always prints it.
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
  const arch = [mk(101, 'Arch One'), mk(102, 'Arch Two'), mk(103, 'Arch Three')].map((x) => Object.assign({}, x, { archTs: now }));
  const laterN = (n) => Array.from({ length: n }, (_, i) => mk(i + 1, 'Later ' + (i + 1)));

  const boot = async (n) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(({ arch, later }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist: [] }));
      localStorage.setItem('vp-archive388.v1', JSON.stringify(arch));
    }, { arch, later: laterN(n) });
    await p.goto(origin + '/?cb=w9undo2' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
  };
  const state = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const arc = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || [];
    const t = document.getElementById('vpToast');
    const ids = (lib.later || []).map((x) => x && x.id).filter(Boolean);
    return {
      later: (lib.later || []).length, arch: arc.length,
      shelf: arc.map((x) => x.title),
      laterArch: (lib.later || []).filter((x) => x && /Arch/.test(x.title || '')).map((x) => x.title),
      dupes: ids.length !== new Set(ids).size,
      toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
      undo: !!(t && t.querySelector('.vp-undo'))
    };
  });
  const click = async (id) => { await p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); }, id); await p.waitForTimeout(800); };
  const restorePicked = async () => { await click('laterArchBtn388'); await click('archManyBtn392'); await click('archManyAll392'); await click('archManyRe392'); };
  const undo = async () => { await p.evaluate(() => { const t = document.getElementById('vpToast'); const b = t && t.querySelector('.vp-undo'); if (b) b.click(); }); await p.waitForTimeout(1200); };
  const waitWindowClosed = async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 20000) { const s = await state(); if (!s.undo) return true; await p.waitForTimeout(250); }
    return false;
  };

  try {
    // A + B: two rows under one Undo, then the same rows restored and undone a second time.
    await boot(48);
    assert.deepEqual([(await state()).later, (await state()).arch], [48, 3], 'the fixture starts where it says it does');
    await restorePicked();
    let s = await state();
    assert.match(s.toast, /Back in Watch later \(2\)/, 'one Undo carries the two rows the restore moved: ' + s.toast);
    assert.deepEqual([s.later, s.arch], [50, 1], 'and the store agrees: ' + JSON.stringify(s));
    await undo();
    s = await state();
    assert.deepEqual([s.later, s.arch], [48, 3], 'the first Undo puts both rows back: ' + JSON.stringify(s));
    assert.deepEqual(s.shelf.slice().sort(), ['Arch One', 'Arch Three', 'Arch Two'], 'all three rows are on the shelf again: ' + JSON.stringify(s.shelf));
    await restorePicked();
    s = await state();
    assert.deepEqual([s.later, s.arch], [50, 1], 'the same rows restore a second time: ' + JSON.stringify(s));
    await undo();
    s = await state();
    assert.deepEqual([s.later, s.arch], [48, 3], 'and the second Undo puts them back again: ' + JSON.stringify(s));
    assert.equal(s.dupes, false, 'no row is in Watch later twice: ' + JSON.stringify(s));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
    s = await state();
    assert.deepEqual([s.later, s.arch], [48, 3], 'after a reload Watch later is 48 and the shelf 3: ' + JSON.stringify(s));
    assert.equal(s.dupes, false, 'and still no duplicate rows after a reload');
    const rowsA = 'repeated undo: 48/3 -> 50/1 -> 48/3 -> 50/1 -> 48/3, no duplicates, same after a reload';

    // C, the true side: at the cap one row really stays, so the window's closing sentence is right.
    await boot(48);
    await restorePicked();
    assert.equal(await waitWindowClosed(), true, 'the Undo window closes on its own');
    s = await state();
    assert.deepEqual(s.shelf, ['Arch Three'], 'one row really stayed on the shelf: ' + JSON.stringify(s.shelf));
    assert.deepEqual(s.laterArch.slice().sort(), ['Arch One', 'Arch Two'], 'and the other two are in Watch later: ' + JSON.stringify(s.laterArch));
    assert.match(s.toast, /Some stayed archived/, 'so the sentence names what happened: ' + s.toast);
    const rowsC1 = 'window closes at the cap: shelf keeps Arch Three, the other two are in Watch later, and the sentence says some stayed';

    // C, the false side: with room nothing stays, so no such sentence may appear.
    await boot(40);
    await restorePicked();
    assert.equal(await waitWindowClosed(), true, 'the Undo window closes on its own here too');
    s = await state();
    assert.deepEqual([s.later, s.arch], [43, 0], 'all three rows moved and the shelf is empty: ' + JSON.stringify(s));
    assert.doesNotMatch(s.toast, /stayed archived/, 'nothing stayed, so nothing claims it did: ' + s.toast);
    const rowsC2 = 'window closes with room: 40 -> 43, shelf empty, no "stayed archived" sentence';

    console.log('PASS the Undo\'s second cases hold\n  ' + [rowsA, rowsC1, rowsC2].join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
