// Round (lane w27), from the library lane's own seam: Watch later has two sort chips and one list, so only one of them
// can be showing a state.
//
// Measured on the tip (app-1.d687045895.js): four videos in Watch later. Press "Sort A to Z" - the list goes A to Z and
// the chip reads "Sort: A to Z". Press "Sort by length" - the list goes shortest first and that chip reads "Sort:
// shortest first", but the A to Z chip still reads "Sort: Z to A" over a list that is not in that order. Press the stale
// chip once and it sorts A to Z, the opposite of what it said. A person reading the two chips cannot tell which order
// the list is in, and the chip that is not in effect misdescribes the list and mispredicts its own press.
//
// The guard reads the order the rows are actually drawn in, and the two chips' own words.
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
  const rows = [
    { id: 'a0000000001', title: 'Delta clip', dur: 600, ts: now - 4 * 1000 },
    { id: 'a0000000002', title: 'Alpha clip', dur: 60, ts: now - 1 * 1000 },
    { id: 'a0000000003', title: 'Charlie clip', dur: 1800, ts: now - 3 * 1000 },
    { id: 'a0000000004', title: 'Bravo clip', dur: 300, ts: now - 2 * 1000 },
  ];
  const boot = async () => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((rows) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: rows, hist: [] }));
    }, rows);
    await p.goto(origin + '/?cb=w27sortchips' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
  };
  const state = () => p.evaluate(() => {
    const ul = document.getElementById('laterList');
    const order = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty'))
      .map((li) => ((li.textContent || '').replace(/\s+/g, ' ').trim().split(' ')[0])) : [];
    const txt = (id) => { const b = document.getElementById(id); return b ? (b.textContent || '').trim() : '(none)'; };
    return { order, az: txt('laterSortAzBtn'), len: txt('laterSortLenBtn') };
  });
  const click = async (id) => { await p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); }, id); await p.waitForTimeout(900); };
  const rowsOut = [];

  try {
    await boot();
    let s = await state();
    assert.deepEqual(s.order, ['Delta', 'Alpha', 'Charlie', 'Bravo'], 'the seeded order is the order stored: ' + JSON.stringify(s.order));
    assert.equal(s.az, 'Sort A to Z', 'before anything is pressed the A to Z chip names the action, not a state: ' + s.az);
    assert.equal(s.len, 'Sort by length', 'and so does the length chip: ' + s.len);

    // 1. A to Z: the list follows the chip, and the other chip stops claiming a state.
    await click('laterSortAzBtn');
    s = await state();
    assert.deepEqual(s.order, ['Alpha', 'Bravo', 'Charlie', 'Delta'], 'A to Z sorts the list: ' + JSON.stringify(s.order));
    assert.equal(s.az, 'Sort: A to Z', 'and the chip says which order it applied: ' + s.az);
    assert.equal(s.len, 'Sort by length', 'the length chip is not in effect, so it names its action: ' + s.len);
    rowsOut.push('A to Z: Alpha, Bravo, Charlie, Delta; the chip reads "Sort: A to Z" and the length chip its action');

    // 2. length: the list follows, and the A to Z chip goes back to its action label instead of naming an order the
    //    list is not in. This is the case the round is for.
    await click('laterSortLenBtn');
    s = await state();
    assert.deepEqual(s.order, ['Alpha', 'Bravo', 'Delta', 'Charlie'], 'shortest first sorts the list by length: ' + JSON.stringify(s.order));
    assert.equal(s.len, 'Sort: shortest first', 'the length chip says which order it applied: ' + s.len);
    assert.equal(s.az, 'Sort A to Z', 'and the A to Z chip does not claim the order the list is not in: ' + s.az);
    rowsOut.push('shortest first: 60s, 300s, 600s, 1800s; the A to Z chip is back to "Sort A to Z"');

    // 3. the other direction, and it still holds after a reload.
    await click('laterSortLenBtn');
    s = await state();
    assert.deepEqual(s.order, ['Charlie', 'Delta', 'Bravo', 'Alpha'], 'longest first is the other way: ' + JSON.stringify(s.order));
    assert.equal(s.az, 'Sort A to Z', 'and the A to Z chip is still not claiming an order: ' + s.az);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
    s = await state();
    assert.deepEqual(s.order, ['Charlie', 'Delta', 'Bravo', 'Alpha'], 'the order survives a reload: ' + JSON.stringify(s.order));
    assert.equal(s.len, 'Sort: longest first', 'and so does the chip that applied it: ' + s.len);
    assert.equal(s.az, 'Sort A to Z', 'and the other chip is still naming its action: ' + s.az);
    rowsOut.push('longest first, then a reload: same order, one chip in a state and the other naming its action');

    console.log('PASS only the sort chip that is in effect names an order\n  ' + rowsOut.join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
