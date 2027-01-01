// Round 15017 (w2): the search summary follows a row removal.
//
// Measured on the base: nine videos across the four lists, the box holding "one", the line reading "Showing 6 of 9 -
// Favourites 3". Removing one of the matched favourite rows left two favourite rows on screen and the line still said
// "Showing 6 of 9 - Favourites 3" - the count only caught up when the next keystroke or chip repainted everything.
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
  const rows = (id) => {
    const l = document.getElementById(id);
    if (!l) return -1;
    return Array.from(l.children).filter((x) => x.tagName === 'LI' && !(x.classList && (x.classList.contains('hist-day') || x.classList.contains('fav-fold-row'))))
      .filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length;
  };
  const e = document.getElementById('libSearchMsg');
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  return {
    msg: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null,
    vis: { queue: rows('queueList'), favs: rows('favList'), later: rows('laterList'), hist: rows('histList') },
    store: { favs: (lib.favs || []).length },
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
      queue: [{ id: 'QAAAAAAAAAA', title: 'Queue one', dur: 600 }, { id: 'QBBBBBBBBBB', title: 'Queue two', dur: 600 }],
      favs: [{ id: 'FAAAAAAAAAA', title: 'Short one', dur: 240 }, { id: 'FBBBBBBBBBB', title: 'Long one', dur: 1800 }, { id: 'FCCCCCCCCCC', title: 'Middle one', dur: 600 }],
      later: [{ id: 'LAAAAAAAAAA', title: 'Later one', dur: 600 }, { id: 'LBBBBBBBBBB', title: 'Later two', dur: 600 }],
      hist: [{ id: 'HAAAAAAAAAA', title: 'Hist one', ts: now - 1000, t: 600, dur: 600, done: true },
             { id: 'HBBBBBBBBBB', title: 'Hist two', ts: now - 2000, t: 0, dur: 600, done: false }],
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
    b.value = 'one';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(900);
  const before = await state(p);
  assert.match(String(before.msg), /^Showing 6 of 9/, 'the search counts six of nine: ' + JSON.stringify(before));
  assert.match(String(before.msg), /Favourites 3/, 'and three favourites: ' + JSON.stringify(before));

  const removed = await p.evaluate(() => {
    const li = document.querySelector('#favList li');
    if (!li) return '(no favourite row)';
    const b = Array.from(li.querySelectorAll('button')).find((x) => /^remove$/i.test((x.textContent || '').trim()));
    if (!b) return '(no remove chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the favourite row carries a Remove chip: ' + removed);
  await p.waitForFunction(() => {
    const e = document.getElementById('libSearchMsg');
    return e && /^Showing 5 of 8/.test((e.textContent || '').replace(/\s+/g, ' ').trim());
  }, null, { timeout: 5000 }).catch(() => {});
  const after = await state(p);
  assert.equal(after.vis.favs, 2, 'the removal leaves two favourite rows: ' + JSON.stringify(after));
  assert.equal(after.store.favs, 2, 'and two in the store: ' + JSON.stringify(after));
  assert.match(String(after.msg), /^Showing 5 of 8/, 'so the summary counts five of eight: ' + JSON.stringify(after));
  assert.match(String(after.msg), /Favourites 2/, 'and two favourites: ' + JSON.stringify(after));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15017: the search summary follows a removal - ' + JSON.stringify({ before: before.msg, after: after.msg }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
