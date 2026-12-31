// Round 14322 (w6): clicking a row in Recently watched keeps focus on that video's row.
//
// Measured on 1376e0005 (20 rows, 390x844, English): a row click moves that video to the top of Recently watched and the
// list is rebuilt - which is right, the order changed - but the button that had focus is destroyed by the rebuild, so
// document.activeElement falls to <body> and a keyboard user loses their place. Round 9008 already moves focus to the
// row that takes the place of a REMOVED row; the open path never did.
//
// What this guard holds, after clicking row 3:
//   the clicked video is the first row (the history moved it there)
//   focus is on that row's .lib-open button, not on <body>
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
const HIST = [];
for (let i = 0; i < 20; i++) {
  let id = 'h';
  for (let k = 0; k < 10; k++) id += ALPHA[(i * 7 + k * 3) % ALPHA.length];
  HIST.push({ id: id, title: 'Video ' + i, ts: Date.now() - i * 60000 });
}

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript((hist) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: hist, favs: [], queue: [], later: [] }));
    }, HIST);
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { window.vpConfirm = async () => true; });

    const before = await p.evaluate(() => {
      const ul = document.getElementById('histList');
      const rows = Array.prototype.slice.call(ul.querySelectorAll('li.lib-item'));
      const target = rows[2];
      const btn = target && target.querySelector('.lib-open');
      if (!btn) return { rows: rows.length, err: 'no row button' };
      window.__hBtn = btn;
      window.__hId = target.getAttribute('data-vid');
      btn.focus();
      return { rows: rows.length, id: window.__hId, focused: document.activeElement === btn };
    });
    assert.equal(before.rows, 20, 'Recently watched painted 20 rows: ' + JSON.stringify(before));
    assert.equal(before.focused, true, 'the history row button could take focus');

    await p.evaluate(() => window.__hBtn.click());
    await p.waitForTimeout(700);

    const after = await p.evaluate(() => {
      const ul = document.getElementById('histList');
      const rows = Array.prototype.slice.call(ul.querySelectorAll('li.lib-item'));
      const first = rows[0];
      const active = document.activeElement;
      return {
        rows: rows.length,
        firstId: first ? first.getAttribute('data-vid') : null,
        activeIsRowButton: !!(active && active.classList && active.classList.contains('lib-open')),
        activeId: (active && active.closest && active.closest('li.lib-item')) ? active.closest('li.lib-item').getAttribute('data-vid') : null,
        activeName: active ? (active.id || active.className || active.tagName) : 'none',
      };
    });

    assert.equal(after.rows, 20, 'Recently watched still shows 20 rows');
    assert.equal(after.firstId, before.id, 'the clicked video moved to the top of Recently watched: ' + JSON.stringify(after));
    assert.equal(after.activeIsRowButton, true, 'focus is on a row button after the click, not on ' + after.activeName);
    assert.equal(after.activeId, before.id, 'focus is on the clicked video\'s own row: ' + JSON.stringify(after));

    console.log('round14322 ok: the clicked row moved to the top and kept focus on its own button');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('round14322 FAIL: ' + (e && e.message)); process.exit(1); });
