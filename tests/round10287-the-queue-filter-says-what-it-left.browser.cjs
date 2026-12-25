// Round 10287 (worker 5, filter chips): the queue's own filter says what it left.
//
// The queue has a Filter box of its own, above the list, and a line beside it that reports what the filter left. Three
// states matter: nothing typed (no line), a word with one match ("1 of 2 shown"), and a word with none ("No queue rows
// match."), with the rows coming back when the box is cleared. A filter that hid everything and said nothing would read as
// a queue that lost its videos.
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
      { queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Apple', dur: 1200 }], favs: [], later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);

    const state = () => p.evaluate(() => {
      const m = document.getElementById('qFilterMsg297');
      const cs = m ? getComputedStyle(m) : null;
      return { msg: (m ? m.textContent : '').trim(), shown: !!m && m.getClientRects().length > 0 && cs.display !== 'none',
        rows: [...document.querySelectorAll('#queueList .lib-item')].filter((e) => e.getClientRects().length > 0).map((e) => e.getAttribute('data-vid')) };
    });

    await p.locator('#qFilter297').scrollIntoViewIfNeeded();
    await p.waitForTimeout(200);
    const reach = await p.evaluate(() => { const b = document.getElementById('qFilter297'); const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return hit === b || b.contains(hit); });
    assert.equal(reach, true, 'the probe can touch the filter box before it types in it');

    const before = await state();
    assert.equal(before.rows.length, 2, 'both queue rows are on screen with an empty filter: ' + before.rows.length);
    assert.equal(before.msg, '', 'and the line says nothing: "' + before.msg + '"');

    await p.locator('#qFilter297').fill('apple'); await p.waitForTimeout(600);
    const one = await state();
    assert.deepEqual(one.rows, ['bbbbbbbbbbb'], 'one word leaves one row, and the row it leaves is the one it matches: ' + JSON.stringify(one.rows));
    assert.match(one.msg, /^1 of 2 shown$/, 'the line counts what it left: "' + one.msg + '"');

    await p.locator('#qFilter297').fill('zzz'); await p.waitForTimeout(600);
    const none = await state();
    assert.equal(none.rows.length, 0, 'a word with no match leaves no row: ' + none.rows.length);
    assert.equal(none.shown, true, 'and the line is on screen to say so');
    assert.match(none.msg, /No queue rows match\./, 'the line says why the queue looks empty: "' + none.msg + '"');

    await p.locator('#qFilter297').fill(''); await p.waitForTimeout(600);
    const cleared = await state();
    assert.deepEqual(cleared.rows, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'clearing the box brings every row back in order: ' + JSON.stringify(cleared.rows));
    assert.equal(cleared.msg, '', 'and the line goes quiet again: "' + cleared.msg + '"');

    console.log('ok: "' + one.msg + '" over ' + one.rows.length + ' row | "' + none.msg + '" over 0 | cleared back to ' + cleared.rows.length + ' rows');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
