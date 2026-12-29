// Round 14295 (w6): playing a queued row moves the row marker, it does not rebuild the queue.
//
// Measured on the tip before this round (50-row queue, 390x844, English): one row click added 54 <li> and 54 <span>
// nodes to #queueList and changed 187-244 attributes, 150-288 ms of handler and 382-544 ms to the next painted frame -
// because addHistory() repainted the whole queue through fillList. The queue itself had not changed: only which row
// carries is-current. The rebuild also destroyed the row button that had focus, so document.activeElement fell to BODY
// and a keyboard user lost their place in the list.
//
// What this guard holds, after a row click:
//   the same <li> elements are still in #queueList (no row was rebuilt)
//   focus is still on that row's .lib-open button, not on BODY
//   is-current and its live row-eq bars moved to the clicked row and to no other row
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
const QUEUE = [];
for (let i = 0; i < 50; i++) {
  let id = 'q';
  for (let k = 0; k < 10; k++) id += ALPHA[(i * 7 + k * 3) % ALPHA.length];
  QUEUE.push({ id: id, title: 'Video ' + i });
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
    await ctx.addInitScript((queue) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: queue, later: [] }));
    }, QUEUE);
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.evaluate(() => document.getElementById('queueBtn').click());
    await p.waitForTimeout(500);

    const before = await p.evaluate(() => {
      const ul = document.getElementById('queueList');
      const rows = Array.prototype.slice.call(ul.querySelectorAll('li.lib-item'));
      const target = rows[2];
      const btn = target.querySelector('.lib-open');
      window.__w6Rows = rows;
      window.__w6Btn = btn;
      btn.focus();
      return { rows: rows.length, focused: document.activeElement === btn, id: target.getAttribute('data-vid') };
    });
    assert.equal(before.rows, 50, 'the queue painted 50 rows before the click: ' + JSON.stringify(before));
    assert.equal(before.focused, true, 'the row button could take focus before the click');

    await p.evaluate(() => window.__w6Btn.click());
    await p.waitForTimeout(700);

    const after = await p.evaluate(() => {
      const ul = document.getElementById('queueList');
      const rows = Array.prototype.slice.call(ul.querySelectorAll('li.lib-item'));
      const same = rows.length === window.__w6Rows.length && rows.every((el, i) => el === window.__w6Rows[i]);
      const target = window.__w6Rows[2];
      const current = rows.filter((el) => el.classList.contains('is-current'));
      return {
        same,
        rows: rows.length,
        focusIsRowButton: document.activeElement === window.__w6Btn,
        active: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : 'none',
        currentCount: current.length,
        currentIsTarget: current.length === 1 && current[0] === target,
        eqOnTarget: !!target.querySelector('.lib-open .row-eq'),
        eqElsewhere: rows.filter((el) => el !== target && el.querySelector('.row-eq')).length,
      };
    });

    assert.equal(after.rows, 50, 'the queue still shows 50 rows after the click');
    assert.equal(after.same, true, 'the queue rows are the same elements after a row click, not rebuilt: ' + JSON.stringify(after));
    assert.equal(after.focusIsRowButton, true, 'focus stays on the clicked row button, not on ' + after.active);
    assert.equal(after.currentIsTarget, true, 'is-current sits on the clicked row and on no other: ' + JSON.stringify(after));
    assert.equal(after.eqOnTarget, true, 'the clicked row carries its live row-eq bars');
    assert.equal(after.eqElsewhere, 0, 'no other row kept row-eq bars');

    console.log('round14295 ok: 50 rows kept their elements, focus stayed on the row button, is-current and row-eq moved to row 3');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('round14295 FAIL: ' + (e && e.message)); process.exit(1); });
