// GUARD-BUDGET: 60 s - one page load with a seeded queue; measured 12 s on this box 2026-12-26
// Round w17: the favourite chip keeps the keyboard after it is pressed.
//
// Measured today: pressing "Add to favourites" on a queue row repainted the row, the button that had the keyboard went
// with it, and the row's own restore landed the keyboard on the move chip - so the next Enter moved the row instead of
// toggling the favourite back. The pin chip kept its own focus; only the favourite chip lost it.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const LIB = { queue: [{ id: 'aaaaaaaaaaa', title: 'First clip' }, { id: 'bbbbbbbbbbb', title: 'Second clip' }], later: [], favs: [], playlists: [] };
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript((lib) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-library.v1', JSON.stringify(lib)); }, LIB);
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    const read = () => p.evaluate(() => {
      const a = document.activeElement;
      const row = document.querySelector('#queueList .lib-item[data-vid="aaaaaaaaaaa"]');
      return { cls: a ? (a.className || '') : '', label: a ? (a.getAttribute('aria-label') || '') : '',
        rowFav: row ? (row.querySelector('.fav-row-chip') || {}).getAttribute && row.querySelector('.fav-row-chip').getAttribute('aria-label') : null,
        favs: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).map((x) => x.id) };
    });
    const before = await read();
    await p.locator('#queueList .lib-item[data-vid="aaaaaaaaaaa"] .fav-row-chip').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    const once = await read();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    const twice = await read();
    console.log('before: ' + JSON.stringify(before));
    console.log('after one press: ' + JSON.stringify(once));
    console.log('after a second press: ' + JSON.stringify(twice));
    assert.ok(/fav-row-chip/.test(once.cls), 'the keyboard did not stay on the favourite chip after the first press (' + once.cls + ')');
    assert.ok(/favourites/i.test(once.label), 'the chip the keyboard is on does not name the favourite action (' + once.label + ')');
    assert.deepEqual(once.favs, ['aaaaaaaaaaa'], 'the first press did not add the favourite');
    assert.deepEqual(twice.favs, [], 'the second press did not take the favourite back - the keyboard was not on the same chip');
    assert.ok(/fav-row-chip/.test(twice.cls), 'the keyboard left the favourite chip after the second press (' + twice.cls + ')');
    console.log('PASS the favourite chip keeps the keyboard');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });
