// Round 10281 (worker 5, filter chips): the count beside a heading follows a length filter.
//
// Favourites with three rows whose lengths are known, the length chip on "over 30 min": every row goes and the card says
// no favourite is in that range, while the count beside the heading still reads "(3)". Round 5651 made these counts follow
// the search box; a length or row filter narrows the same list the same way and the count did not follow it.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection. Lengths go into the store directly, because the backup
// import writes favourites as {id, title, pin} and drops every other field.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const FAV = [{ id: 'ddddddddddd', title: 'Short one', dur: 30 }, { id: 'eeeeeeeeeee', title: 'Mid one', dur: 300 }, { id: 'fffffffffff', title: 'Long one', dur: 1200 }];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); }, { queue: [], favs: FAV, later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(500);

    const state = () => p.evaluate(() => {
      const head = document.getElementById('lhFavs');
      const count = head && head.parentNode ? head.parentNode.querySelector('.lib-count') : null;
      return { count: count ? (count.textContent || '').trim() : '(no count element)',
        countVisible: !!count && count.getClientRects().length > 0,
        rows: [...document.querySelectorAll('#favList .lib-item')].filter((e) => e.getClientRects().length > 0).length,
        lenChip: (document.getElementById('favLenBtn304').textContent || '').trim() };
    });

    const before = await state();
    assert.equal(before.count, '(3)', 'the count beside the heading counts the three favourites: "' + before.count + '"');
    assert.equal(before.rows, 3, 'and all three are on screen');

    await p.locator('#favLenBtn304').scrollIntoViewIfNeeded();
    await p.waitForTimeout(200);
    const reach = await p.evaluate(() => { const b = document.getElementById('favLenBtn304'); const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return hit === b || b.contains(hit); });
    assert.equal(reach, true, 'the probe can touch the length chip before it taps it');

    for (let i = 0; i < 3; i++) { await p.locator('#favLenBtn304').click(); await p.waitForTimeout(500); }
    const dead = await state();
    assert.equal(dead.lenChip, 'Length: over 30 min', 'the length chip is on a range no row is in: "' + dead.lenChip + '"');
    assert.equal(dead.rows, 0, 'no favourite is in that range');
    assert.equal(dead.count, '', 'the count does not claim three videos over an empty list: it reads "' + dead.count + '"');

    await p.locator('#favLenBtn304').click(); await p.waitForTimeout(600);
    const back = await state();
    assert.equal(back.lenChip, 'Length: All', 'the chip is back to All: "' + back.lenChip + '"');
    assert.equal(back.count, '(3)', 'and the count is back with the rows: "' + back.count + '"');

    console.log('ok: count "' + before.count + '" with ' + before.rows + ' rows | "' + dead.count + '" with ' + dead.rows + ' rows under "' + dead.lenChip + '" | back to "' + back.count + '"');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
