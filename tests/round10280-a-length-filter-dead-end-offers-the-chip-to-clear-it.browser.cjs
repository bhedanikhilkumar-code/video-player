// Round 10280 (worker 5, filter chips): a length filter that hides every row offers the chip that turns it off.
//
// Favourites with three rows whose lengths are known, the length chip cycled to "over 30 min": every row goes, the card
// says "No favourite is in this length range - turn the length filter off to see the full list", and the chip that turns
// it off never appeared, because the condition behind it begins with `!!q` - it only ever fires with text in the search
// box. So the app told the person to turn a filter off and gave them no control to do it with.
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

    // rows can be hidden or not drawn at all, so this counts what is on screen rather than what is in the DOM
    const shownRows = () => p.evaluate(() => [...document.querySelectorAll('#favList .lib-item')].filter((e) => e.getClientRects().length > 0).length);
    const chipState = () => p.evaluate(() => {
      const len = document.getElementById('favLenBtn304');
      const off = document.getElementById('libSearchLenOffBtn5556');
      return { lenText: (len.textContent || '').trim(), offText: (off.textContent || '').trim(),
        offVisible: off.getClientRects().length > 0, offHidden: off.hidden };
    });

    assert.equal(await shownRows(), 3, 'the three favourites are on screen before the filter');

    await p.locator('#favLenBtn304').scrollIntoViewIfNeeded();
    await p.waitForTimeout(200);
    const reach = await p.evaluate(() => { const b = document.getElementById('favLenBtn304'); const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return hit === b || b.contains(hit); });
    assert.equal(reach, true, 'the probe can touch the length chip before it taps it');

    for (let i = 0; i < 3; i++) { await p.locator('#favLenBtn304').click(); await p.waitForTimeout(500); }
    const dead = await chipState();
    assert.equal(dead.lenText, 'Length: over 30 min', 'the length chip is on a range no row is in: "' + dead.lenText + '"');
    assert.equal(await shownRows(), 0, 'no favourite is in that range');

    assert.equal(dead.offVisible, true, 'the chip that turns the length filter off is offered: it read "' + dead.offText + '" and ' + (dead.offHidden ? 'was hidden' : 'was in the DOM but laid out nowhere'));
    assert.match(dead.offText, /Turn off length filters/i, 'the way-out chip names the filter that is in the way: "' + dead.offText + '"');

    await p.locator('#libSearchLenOffBtn5556').click();
    await p.waitForTimeout(800);
    assert.equal(await shownRows(), 3, 'the way out brings every favourite back');
    const back = await chipState();
    assert.equal(back.lenText, 'Length: All', 'and the length chip says it is off again: "' + back.lenText + '"');
    assert.equal(back.offVisible, false, 'the way-out chip goes away once there is nothing to escape');

    console.log('ok: "over 30 min" hid all three and offered "' + dead.offText + '"; the tap brought back ' + (await shownRows()) + ' rows with the chip back at "' + back.lenText + '"');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
