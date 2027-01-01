// Round 15135 (w2): taking one video out of Favourites takes the heading's count down with it.
//
// Measured on the base: three favourites, heading "(3)". Removing one from its own row took the store to two and the list
// to two rows, and the heading stayed at "(3)" - while the row's own line already said "2 unwatched".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const view = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const h = document.getElementById('lhFavs');
  const c = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
  const rows = Array.from(document.querySelectorAll('#favList > li'));
  return {
    count: c ? (c.textContent || '').trim() : null,
    store: (lib.favs || []).length,
    titles: (lib.favs || []).map(x => x.title).join('|'),
    rows: rows.filter(x => x.style.display !== 'none' && x.offsetParent !== null).length,
  };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], later: [],
      favs: [{ id: 'F3AAAAAAAA1', title: 'Fav one', dur: 600 },
             { id: 'F3BBBBBBBB2', title: 'Fav two', dur: 600 },
             { id: 'F3CCCCCCCC3', title: 'Fav three', dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { const b = document.getElementById('lhFavs'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const before = await view(p);
  assert.equal(before.count, '(3)', 'three favourites say three: ' + JSON.stringify(before));
  assert.equal(before.rows, 3, 'and the list shows three: ' + JSON.stringify(before));

  const clicked = await p.evaluate(() => {
    const row = Array.from(document.querySelectorAll('#favList > li')).find(x => (x.textContent || '').indexOf('Fav two') >= 0);
    if (!row) return 'no row';
    const b = Array.from(row.querySelectorAll('button')).find(x => /remove|✕/i.test((x.className || '') + (x.getAttribute('aria-label') || '') + (x.textContent || '')));
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the row has its remove control: ' + clicked);
  await p.waitForTimeout(1200);

  const after = await view(p);
  assert.equal(after.store, 2, 'the store has two: ' + JSON.stringify(after));
  assert.equal(after.rows, 2, 'the list shows two: ' + JSON.stringify(after));
  assert.equal(after.count, '(2)', 'and the heading counts two, not the three it counted before: ' + JSON.stringify(after));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15135: the favourites heading follows a row removal - ' + JSON.stringify({ before: before.count, after: after.count, store: after.store }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
