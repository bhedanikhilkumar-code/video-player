// Round 8766 (w6): the unavailable-video check said "saved videos" while it skips the archive shelf.
//
// The card asks YouTube for a thumbnail of every distinct video in the queue, favourites, Watch later, history and
// playlists - and not the archived shelf, which is the one list whose whole purpose is holding videos you keep and do
// not watch. Its sentence said "Finds saved videos that were deleted, made private or blocked", so a person who parks
// lectures in the archive runs the check, reads "None look unavailable" and believes the archive was checked. The words
// name the lists now, which is what the code does.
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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const desc = await p.evaluate(() => {
    const card = Array.from(document.querySelectorAll('details')).find((d) => {
      const s = d.querySelector('summary');
      return s && /unavailable video check/i.test(s.textContent || '');
    });
    const d = card && card.querySelector('.r239-desc');
    return d ? (d.textContent || '').replace(/\s+/g, ' ').trim() : null;
  });
  assert.ok(desc, 'the unavailable-video check card is on the page');

  // The sentence must name the lists it actually checks, because it does not check the archive shelf.
  const named = ['queue', 'favourites', 'watch later', 'history', 'playlists'].filter((w) => new RegExp(w, 'i').test(desc));
  assert.ok(named.length >= 3, 'the sentence names the lists it checks, not "saved videos": ' + desc);
  assert.doesNotMatch(desc, /^finds saved videos/i, 'the sentence no longer promises every saved video: ' + desc);

  await browser.close(); srv.close();
  console.log('round8766: the unavailable check names its lists -', JSON.stringify(desc));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
