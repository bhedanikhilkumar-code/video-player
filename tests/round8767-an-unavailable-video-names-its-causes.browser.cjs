// Round 8767 (w6): a saved video that no longer exists was blamed on its owner.
//
// YouTube's embed API answers 101/150 for a video it will not play here, and that covers three different situations: the
// owner turned embedding off, the video went private, or it was deleted. The app answered all three with "This video's
// owner has disabled playback on other sites" - a confident cause, and the wrong one for the case an archive exists to
// meet: a video saved months ago that has since gone. The line names the possibilities now, the way the code-100 line
// already did.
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
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    // A video the archive kept long after it stopped existing.
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'AAAAAAAAAAA', title: 'Gone archived video' }]));
  } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.evaluate(() => { const b = document.getElementById('laterArchBtn388'); if (b) b.click(); });
  await p.waitForTimeout(700);

  const sel = '#archList388 li[data-vid="AAAAAAAAAAA"] .lib-open';
  await p.evaluate((sel) => { const e = document.querySelector(sel); if (e) e.scrollIntoView({ block: 'center' }); }, sel);
  await p.waitForTimeout(300);
  await p.click(sel, { timeout: 8000 });

  // The app answers within a second; give it a generous window, and read the line it painted.
  const said = await p.waitForFunction(() => {
    const e = document.getElementById('playerError');
    if (!e || e.hidden || !e.offsetParent) return null;
    const t = (e.textContent || '').replace(/\s+/g, ' ').trim();
    return t || null;
  }, null, { timeout: 20000 }).then((h) => h.jsonValue());

  assert.match(said, /private|deleted/i, 'the line names that the video may be gone, not only its owner: ' + said);
  assert.match(said, /owner|other sites/i, 'and it still names the embedding case: ' + said);

  await browser.close(); srv.close();
  console.log('round8767: an unplayable saved video names its possible causes -', JSON.stringify(said));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
