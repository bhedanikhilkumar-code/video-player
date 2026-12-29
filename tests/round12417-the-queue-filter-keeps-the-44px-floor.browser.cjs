// Round 12417 (worker 5, tap floor): the queue's Filter box keeps the app's 44px floor on a touch screen.
//
// The stylesheet lifts .lib-item .chip, .q-mv and .q-grip to 44px under (hover:none) and (pointer:coarse), and round 3358 fixed
// the storage head chips the same way. The queue's own Filter box declared min-height 40px and measured 316x40 on a 390x844
// touch screen - 4px under the floor the controls beside it already keep.
//
// The guard holds both halves: on a coarse pointer the box is at least 44 tall, and it still filters when typed in - a box
// stretched to pass the measurement but no longer wired would fail the second half. A mouse keeps the compact 40px layout, so
// the fix is scoped to the pointer that needs it.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const open = async (coarse) => {
    const opts = { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' };
    if (coarse) { opts.hasTouch = true; opts.isMobile = true; }
    const ctx = await br.newContext(opts);
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Apple', dur: 60 }], favs: [], later: [], hist: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);
    return { ctx, p };
  };

  try {
    // 1. a touch screen keeps the floor and the box still filters
    const a = await open(true);
    const coarse = await a.p.evaluate(() => matchMedia('(pointer:coarse)').matches);
    assert.equal(coarse, true, 'the harness really is a coarse pointer');
    const box = a.p.locator('#qFilter297');
    await box.scrollIntoViewIfNeeded();
    const h = await a.p.evaluate(() => Math.round(document.getElementById('qFilter297').getBoundingClientRect().height));
    assert.ok(h >= 44, 'the Filter box is at least 44 px tall on a touch screen, it is ' + h);
    const reach = await a.p.evaluate(() => { const b = document.getElementById('qFilter297'); const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return hit === b || b.contains(hit); });
    assert.equal(reach, true, 'the probe can touch the box before it types in it');
    await box.fill('apple');
    await a.p.waitForTimeout(700);
    const filtered = await a.p.evaluate(() => ({
      rows: [...document.querySelectorAll('#queueList .lib-item')].filter((e) => e.getClientRects().length > 0).map((e) => e.getAttribute('data-vid')),
      msg: (document.getElementById('qFilterMsg297').textContent || '').trim() }));
    assert.deepEqual(filtered.rows, ['bbbbbbbbbbb'], 'the box still filters the queue: ' + JSON.stringify(filtered.rows));
    assert.match(filtered.msg, /^1 of 2 shown$/, 'and the line beside it still counts what it left: "' + filtered.msg + '"');
    await a.ctx.close();

    // 2. a mouse keeps the compact layout, so the fix is scoped to the pointer that needs it
    const b = await open(false);
    const fine = await b.p.evaluate(() => matchMedia('(pointer:coarse)').matches);
    assert.equal(fine, false, 'the second harness really is a fine pointer');
    const h2 = await b.p.evaluate(() => Math.round(document.getElementById('qFilter297').getBoundingClientRect().height));
    assert.equal(h2, 40, 'a mouse keeps the compact 40 px box, it is ' + h2);
    await b.ctx.close();

    console.log('ok: coarse ' + h + ' px tall and filters 2 rows to 1, fine pointer stays ' + h2 + ' px');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
