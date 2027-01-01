// Round 15172 (w2): a video restored from the bin goes back where it was, and says so when it cannot.
//
// Measured on the base: three favourites, remove the middle one from its row, restore it from the bin - the row came back
// on TOP (Fav two | Fav one | Fav three) instead of where it stood, while the row's own Undo puts it back in place.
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

const snap = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const t = document.querySelector('[class*=toast-text]');
  const h = document.getElementById('lhFavs');
  const c = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
  const bin = document.getElementById('binBtn');
  return { favs: (lib.favs || []).map(x => x.title).join('|'), count: c ? (c.textContent || '').trim() : null,
    binBtn: bin ? (bin.textContent || '').trim() : null,
    note: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : null };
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
      hist: [], later: [], queue: [],
      favs: [{ id: 'F7AAAAAAAA1', title: 'Fav one', dur: 600 },
             { id: 'F7BBBBBBBB2', title: 'Fav two', dur: 600 },
             { id: 'F7CCCCCCCC3', title: 'Fav three', dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const openPage = async () => {
    const ctx2 = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
    await ctx2.addInitScript(() => { try {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], later: [], queue: [],
        favs: [{ id: 'F7AAAAAAAA1', title: 'Fav one', dur: 600 },
               { id: 'F7BBBBBBBB2', title: 'Fav two', dur: 600 },
               { id: 'F7CCCCCCCC3', title: 'Fav three', dur: 600 },
               { id: 'F7DDDDDDDD4', title: 'Fav four', dur: 600 }] }));
    } catch (e) {} });
    const dead = (r) => r.abort('failed');
    await ctx2.route('**youtube.com/**', dead);
    await ctx2.route('**youtube-nocookie.com/**', dead);
    const p = await ctx2.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
    await p.evaluate(() => { const b = document.getElementById('lhFavs'); if (b) b.click(); });
    await p.waitForTimeout(800);
    return p;
  };

  const removeRow = (p, title) => p.evaluate((t) => {
    const row = Array.from(document.querySelectorAll('#favList > li')).find(x => (x.textContent || '').indexOf(t) >= 0);
    if (!row) return 'no row ' + t;
    const b = Array.from(row.querySelectorAll('button')).find(x => /remove/i.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no chip';
    b.click(); return 'clicked';
  }, title);
  const restoreFromBin = (p, which) => p.evaluate((idx) => {
    const btn = document.getElementById('binBtn');
    if (btn && document.getElementById('binPanel').hidden) btn.click();
    const list = document.getElementById('binList');
    const btns = list ? Array.from(list.querySelectorAll('button')).filter(x => x.offsetParent !== null) : [];
    if (!btns.length) return 'no restore chip';
    const b = btns[Math.min(idx || 0, btns.length - 1)];
    b.click(); return 'clicked';
  }, which || 0);

  // (a) the middle row goes back where it stood
  const pa = await openPage();
  assert.equal(await removeRow(pa, 'Fav two'), 'clicked');
  await pa.waitForTimeout(1000);
  const goneA = await snap(pa);
  assert.equal(goneA.favs, 'Fav one|Fav three|Fav four', 'three left: ' + JSON.stringify(goneA));
  assert.equal(await restoreFromBin(pa), 'clicked');
  await pa.waitForTimeout(1200);
  const backA = await snap(pa);
  assert.equal(backA.favs, 'Fav one|Fav two|Fav three|Fav four', 'the middle row comes back in the middle: ' + JSON.stringify(backA));
  assert.equal(backA.count, '(4)', 'and the heading counts four: ' + JSON.stringify(backA));
  assert.match(String(backA.note), /^Restored(\s|$)/, 'and the note just says restored: ' + JSON.stringify(backA));
  assert.ok(!/to the top/.test(String(backA.note)), 'without claiming it moved: ' + JSON.stringify(backA));
  await pa.context().close();

  // (b) the last row goes back last
  const pb = await openPage();
  assert.equal(await removeRow(pb, 'Fav three'), 'clicked');
  await pb.waitForTimeout(1000);
  assert.equal(await restoreFromBin(pb), 'clicked');
  await pb.waitForTimeout(1200);
  const backB = await snap(pb);
  assert.equal(backB.favs, 'Fav one|Fav two|Fav three|Fav four', 'the last row comes back last: ' + JSON.stringify(backB));
  await pb.context().close();

  // (c) both neighbours gone: the row goes on top and the note says so
  const pc = await openPage();
  assert.equal(await removeRow(pc, 'Fav two'), 'clicked');
  await pc.waitForTimeout(900);
  assert.equal(await removeRow(pc, 'Fav one'), 'clicked');
  await pc.waitForTimeout(900);
  assert.equal(await removeRow(pc, 'Fav three'), 'clicked');
  await pc.waitForTimeout(900);
  const only = await snap(pc);
  assert.equal(only.favs, 'Fav four', 'only the untouched row is left: ' + JSON.stringify(only));
  const picked = await pc.evaluate(() => {
    const btn = document.getElementById('binBtn');
    if (btn && document.getElementById('binPanel').hidden) btn.click();
    const list = document.getElementById('binList');
    const b = list ? Array.from(list.querySelectorAll('button')).find(x => x.offsetParent !== null && /Fav two/.test(x.getAttribute('aria-label') || '')) : null;
    if (!b) return 'no entry for Fav two';
    b.click(); return 'clicked';
  });
  assert.equal(picked, 'clicked', 'the bin holds the row: ' + picked);
  await pc.waitForTimeout(1300);
  const backC = await snap(pc);
  assert.equal(backC.favs, 'Fav two|Fav four', 'with no neighbour left it goes on top: ' + JSON.stringify(backC));
  assert.match(String(backC.note), /^Restored to the top/, 'and the note says it moved: ' + JSON.stringify(backC));
  assert.equal(backC.count, '(2)', 'and the heading counts two: ' + JSON.stringify(backC));
  await pc.context().close();

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15172: a bin restore goes back where the row stood - ' + JSON.stringify({ a: backA.favs, b: backB.favs, c: backC.favs, note: backC.note }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
