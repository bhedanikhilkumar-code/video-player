// Round 15058 (w2): an undo puts the counts and the summary back, not only the row.
//
// Measured on the base: three favourites, the box holding "a", the summary "Showing 3 of 3 - Favourites 3". Removing one
// row took the count to (2) and the summary to "Showing 2 of 2 - Favourites 2"; pressing Undo put the row back - three
// rows on screen, three in the store - and left the heading at (2) and the summary at "Showing 2 of 2". The light
// repaint an undo uses does not write either of them.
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

const state = (p) => p.evaluate(() => {
  const count = (headId, listId) => {
    const h = document.getElementById(headId);
    const c = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
    const l = document.getElementById(listId);
    const rows = l ? Array.from(l.children).filter((x) => x.tagName === 'LI' && !(x.classList && (x.classList.contains('hist-day') || x.classList.contains('fav-fold-row')))) : [];
    return { heading: c ? (c.textContent || '').trim() : null, visible: rows.filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length };
  };
  const e = document.getElementById('libSearchMsg');
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  return {
    favs: count('lhFavs', 'favList'),
    hist: count('lhHist', 'histList'),
    msg: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null,
    store: { favs: (lib.favs || []).length, hist: (lib.hist || []).length },
    undo: Array.from(document.querySelectorAll('.vp-undo')).length,
  };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    const now = Date.now();
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [],
      favs: [{ id: 'FAAAAAAAAAA', title: 'Alpha one', dur: 600 },
             { id: 'FBBBBBBBBBB', title: 'Beta two', dur: 600 },
             { id: 'FCCCCCCCCCC', title: 'Gamma three', dur: 600 }],
      hist: [{ id: 'HAAAAAAAAAA', title: 'Half a', ts: now - 1000, t: 120, dur: 600, done: false },
             { id: 'HBBBBBBBBBB', title: 'Half b', ts: now - 2000, t: 60, dur: 600, done: false }],
    }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1600);

  await p.evaluate(() => {
    const b = document.getElementById('libSearch');
    b.value = 'a';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(900);
  const before = await state(p);
  assert.equal(before.favs.heading, '(3)', 'the heading counts three favourites: ' + JSON.stringify(before));
  assert.match(String(before.msg), /Favourites 3/, 'and the summary agrees: ' + JSON.stringify(before));

  // 1. a favourites row: remove, then Undo
  const removed = await p.evaluate(() => {
    const li = document.querySelector('#favList li');
    if (!li) return '(no favourite row)';
    const b = Array.from(li.querySelectorAll('button')).find((x) => /^remove$/i.test((x.textContent || '').trim()));
    if (!b) return '(no remove chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the favourite row carries a Remove chip: ' + removed);
  await p.waitForTimeout(900);
  const gone = await state(p);
  assert.equal(gone.store.favs, 2, 'the removal takes one out of the store: ' + JSON.stringify(gone));
  assert.equal(gone.favs.heading, '(2)', 'and the heading follows it: ' + JSON.stringify(gone));
  assert.equal(gone.undo, 1, 'the note offers one Undo: ' + JSON.stringify(gone));

  const undone = await p.evaluate(() => {
    const b = document.querySelector('.vp-undo');
    if (!b) return '(no undo chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(undone, 'clicked', 'Undo is reachable: ' + undone);
  await p.waitForFunction(() => {
    const h = document.getElementById('lhFavs');
    const c = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
    const e = document.getElementById('libSearchMsg');
    return c && c.textContent.trim() === '(3)' && e && /Favourites 3/.test(e.textContent || '');
  }, null, { timeout: 5000 }).catch(() => {});
  const back = await state(p);
  assert.equal(back.store.favs, 3, 'Undo puts the row back in the store: ' + JSON.stringify(back));
  assert.equal(back.favs.visible, 3, 'and on the screen: ' + JSON.stringify(back));
  assert.equal(back.favs.heading, '(3)', 'so the heading counts three again: ' + JSON.stringify(back));
  assert.match(String(back.msg), /Favourites 3/, 'and the summary says three again: ' + JSON.stringify(back));
  assert.equal(back.undo, 0, 'and the Undo chip is gone with its note, so no dead second press: ' + JSON.stringify(back));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15058: an undo puts the counts and the summary back - ' + JSON.stringify({ gone: gone.favs, back: back.favs, msg: back.msg }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
