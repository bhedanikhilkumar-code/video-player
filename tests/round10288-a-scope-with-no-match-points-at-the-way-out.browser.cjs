// Round 10288 (worker 5, search box): a scope with no match points at the way out, and the way out works.
//
// The library search can be narrowed to one list. A word that matches nothing in that list but matches something elsewhere
// has a way out - a "Search all lists" chip - and the line beside the box names it. Pressing it widens the scope, shows the
// match and takes the chip away again. A dead end with no chip, or a chip that led nowhere, would leave the person to guess.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection.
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

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); },
      { queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }], favs: [{ id: 'ddddddddddd', title: 'Kite', dur: 300 }], later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);

    const state = () => p.evaluate(() => {
      const b = document.getElementById('libSearchAllBtn5551');
      const cs = b ? getComputedStyle(b) : null;
      const pressed = [...document.querySelectorAll('#libScope button')].filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.textContent.trim());
      return { msg: (document.getElementById('libSearchMsg').textContent || '').trim(),
        chipShown: !!b && b.getClientRects().length > 0 && cs.display !== 'none',
        scope: pressed.join(','),
        favRows: [...document.querySelectorAll('#favList .lib-item')].filter((e) => e.getClientRects().length > 0).length,
        queueRows: [...document.querySelectorAll('#queueList .lib-item')].filter((e) => e.getClientRects().length > 0).length };
    });

    const queueChip = p.locator('#libScope button', { hasText: 'Queue' }).first();
    await queueChip.scrollIntoViewIfNeeded();
    await queueChip.click();
    await p.waitForTimeout(400);
    const narrowed = await state();
    assert.equal(narrowed.scope, 'Queue', 'the scope is narrowed to the queue: "' + narrowed.scope + '"');
    assert.equal(narrowed.chipShown, false, 'and with no word typed there is no way-out chip to show: ' + narrowed.chipShown);

    await p.locator('#libSearch').fill('kite');
    await p.waitForTimeout(700);
    const dead = await state();
    assert.equal(dead.queueRows, 0, 'the word matches nothing in the queue scope: ' + dead.queueRows);
    assert.equal(dead.chipShown, true, 'the way out is offered: line "' + dead.msg + '"');
    assert.match(dead.msg, /Search all lists/, 'and the line names the chip rather than leaving the person to find it: "' + dead.msg + '"');

    await p.locator('#libSearchAllBtn5551').click();
    await p.waitForTimeout(700);
    const widened = await state();
    assert.equal(widened.scope, 'All', 'the chip widens the scope: "' + widened.scope + '"');
    assert.equal(widened.favRows, 1, 'the match it promised is on screen: ' + widened.favRows);
    assert.match(widened.msg, /Showing 1 of 2 videos · Favourites 1/, 'and the line reports it: "' + widened.msg + '"');
    assert.equal(widened.chipShown, false, 'the way-out chip goes away once there is nothing to escape: ' + widened.chipShown);

    console.log('ok: Queue scope + "kite" -> "' + dead.msg + '" with the chip shown; the tap widened to ' + widened.scope + ' and showed ' + widened.favRows + ' favourite row');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
