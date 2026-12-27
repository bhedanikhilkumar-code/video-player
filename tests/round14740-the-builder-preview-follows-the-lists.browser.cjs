// GUARD-BUDGET: 40 s - measured 15 to 20 s on this box in the lane's own runs at 2026-12-27 01:5x.
// Round 14740 (lane w27): the rules builder's "Matches: N" follows the lists it counts.
//
// Measured on the tip (2026-12-27, app-1.7a33bd252f.js): with the builder open on "Saved in list = Favourites" over two
// favourites it read "Matches: 2" - right. Removing one of those favourite rows from the list beside it left the builder
// still reading "Matches: 2", and pressing Apply then showed one row and "Favourites 1". The count is painted only when
// the builder's own fields change, so a row that leaves the library leaves the preview behind.
//
// The guard reads the preview line and the rows: the preview must count what Apply will show, after a row has gone.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1100 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const v = (id, title, dur) => ({ id, title, dur, ts: now - 3600 * 1000 });
  const lib = { queue: [], hist: [], later: [v('k0000000013','alpha later',900)],
                favs: [v('k0000000011','alpha fav',300), v('k0000000015','beta fav',600)] };
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.evaluate((d) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(d)); }, lib);
  await p.goto(origin + '/?cb=w27builder' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1700);
  // The preview line: the hint inside the card that holds the builder's Apply chip.
  const preview = () => p.evaluate(() => {
    const words = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const btn = document.getElementById('sbApply487');
    let card = btn;
    for (let i = 0; i < 8 && card; i++) { card = card.parentElement; if (card && card.querySelector('input, select')) break; }
    if (!card) return '(no builder)';
    const el = Array.from(card.querySelectorAll('p, span, div')).filter((x) => /^Matches: \d+/.test(words(x))).pop();
    return el ? words(el) : '(no count)';
  });
  try {
    // open the builder
    await p.evaluate(() => {
      const btn = document.getElementById('sbApply487'); let card = btn;
      for (let i = 0; i < 8 && card; i++) { card = card.parentElement; if (card && card.querySelector('input, select')) break; }
      if (card && card.tagName === 'DETAILS') card.open = true;
      else if (card) { const d = card.closest('details'); if (d) d.open = true; }
    });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const sel = document.getElementById('sbList487'); sel.value = 'is:fav'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(900);
    const start = await preview();
    assert.equal(start, 'Matches: 2', 'two favourites under "Saved in list = Favourites" must read two - the builder said "' + start + '"');

    // a favourite leaves the list beside the open builder
    const removed = await p.evaluate(() => {
      const li = document.querySelector('#favList li.lib-item');
      if (!li) return 'no fav row';
      const b = Array.from(li.querySelectorAll('button')).find((x) => /^Remove$/.test((x.textContent || '').trim()));
      if (!b) return 'no remove chip';
      b.click(); return 'removed';
    });
    assert.equal(removed, 'removed', 'the guard needs a favourite row with its Remove chip - it found ' + removed);
    await p.waitForTimeout(1600);
    const after = await preview();
    assert.equal(after, 'Matches: 1',
      'one favourite left, so the builder must count one - it still said "' + after + '" while the list beside it held one row');

    // and Apply agrees with the count
    await p.evaluate(() => document.getElementById('sbApply487').click());
    await p.waitForTimeout(1200);
    const shown = await p.evaluate(() => {
      const words = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
      const rows = Array.from(document.querySelectorAll('#favList li')).filter((li) => li.getClientRects().length && li.classList.contains('lib-item')).length;
      return { rows, summary: words(document.getElementById('libSearchMsg')) };
    });
    assert.equal(shown.rows, 1, 'Apply must leave the one row the count promised - it left ' + shown.rows);
    console.log('ok: the builder counted one after the row left ("' + after + '") and Apply showed ' + shown.rows);
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });
