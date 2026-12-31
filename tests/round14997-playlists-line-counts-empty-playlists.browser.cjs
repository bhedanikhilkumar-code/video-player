// Round 14997 (w2): the playlists line says how many there are, even when none holds a video.
//
// Measured on the base: one saved playlist with no videos draws its card saying "0 videos", and the line above it -
// "N playlists - M videos" - is empty, because it was shown only when some playlist held a video. The card told the
// truth and the collection's own count vanished with the videos.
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

async function page(browser, origin, playlists) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript((pls) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    if (!localStorage.getItem('vp-playlists.v1')) localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
  } catch (e) {} }, playlists);
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  return { ctx, p };
}
const line = (p) => p.evaluate(() => {
  const e = document.getElementById('plTotalLine');
  return e ? { text: (e.textContent || '').replace(/\s+/g, ' ').trim(), hidden: e.hidden === true } : null;
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // 1. one playlist, no videos: the line still counts the playlist
  const one = await page(browser, origin, [{ id: 'PL1', name: 'Empty one', items: [] }]);
  const empty = await line(one.p);
  assert.ok(empty, 'the playlists line is on the page: ' + JSON.stringify(empty));
  assert.equal(empty.hidden, false, 'and it is shown for a saved empty playlist: ' + JSON.stringify(empty));
  assert.equal(empty.text, '1 playlist · 0 videos', 'saying the truth the card already tells: ' + JSON.stringify(empty));
  await one.ctx.close();

  // 2. two playlists, both empty: both are counted
  const two = await page(browser, origin, [
    { id: 'PL1', name: 'Empty one', items: [] },
    { id: 'PL2', name: 'Empty two', items: [] },
  ]);
  const both = await line(two.p);
  assert.equal(both.hidden, false, 'two empty playlists are shown too: ' + JSON.stringify(both));
  assert.equal(both.text, '2 playlists · 0 videos', 'and both are counted: ' + JSON.stringify(both));
  await two.ctx.close();

  // 3. no playlists at all: there is nothing to count, so the line stays away
  const none = await page(browser, origin, []);
  const gone = await line(none.p);
  assert.ok(gone && (gone.hidden === true || gone.text === ''), 'with no playlists the line stays away: ' + JSON.stringify(gone));
  await none.ctx.close();

  // 4. a playlist with a video still reads as before
  const filled = await page(browser, origin, [{ id: 'PL1', name: 'Study', items: [{ id: 'AAAAAAAAAAA', title: 'A one', dur: 600 }] }]);
  const filledLine = await line(filled.p);
  assert.equal(filledLine.hidden, false, 'a playlist with a video keeps its line: ' + JSON.stringify(filledLine));
  assert.match(filledLine.text, /^1 playlist · 1 video\b/, 'with its count: ' + JSON.stringify(filledLine));
  await filled.ctx.close();

  await browser.close(); srv.close();
  console.log('round14997: the playlists line counts empty playlists - ' + JSON.stringify({ empty, both, gone, filled: filledLine }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
