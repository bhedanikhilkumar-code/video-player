// Round 8794 (w6): the resume card offered to pick up a video that was already over.
//
// The card reads its own store, vp-resume.v1 ({id, title, t, dur}), not the library history. Its guard dropped a saved
// point when the history row was marked done, and dropped anything under ten seconds, but nothing looked at the saved
// point against the video's own length - so a video watched to its last second kept a card reading "Continue where you
// left off: Title at 10:00", and pressing Continue landed on the final frame and ended.
//
// A finished video is not something to continue. The card now drops a saved point that is at or past the end, the same
// way it already drops a done row, and says nothing.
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

  async function read(resume) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(({ resume }) => { try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'M7lc1UVf-VE', title: 'Half watched', t: resume.t, dur: resume.dur, ts: Date.now() - 3600e3 }], playlists: [] }));
      localStorage.setItem('vp-resume.v1', JSON.stringify(resume));
    } catch (e) {} }, { resume });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const out = await p.evaluate(() => {
      const box = document.getElementById('resumeBox');
      const txt = document.getElementById('resumeText');
      const vis = !!(box && (box.offsetParent || box.getClientRects().length)) && !(box && box.hidden);
      return { visible: vis, text: txt ? (txt.textContent || '').replace(/\s+/g, ' ').trim() : null, stored: localStorage.getItem('vp-resume.v1') };
    });
    await ctx.close();
    return out;
  }

  // A video watched to its last second must not be offered.
  const finished = await read({ id: 'M7lc1UVf-VE', title: 'Half watched', t: 600, dur: 600 });
  assert.equal(finished.visible, false, 'the card does not offer to continue a video that is already over: ' + JSON.stringify(finished));

  // And a half-watched one still is offered, with the right time.
  const half = await read({ id: 'M7lc1UVf-VE', title: 'Half watched', t: 120, dur: 600 });
  assert.equal(half.visible, true, 'a half-watched video still gets its card: ' + JSON.stringify(half));
  assert.match(half.text || '', /at 2:00/, 'and the card names the saved point: ' + JSON.stringify(half));

  await browser.close(); srv.close();
  console.log('round8794: the resume card does not offer a finished video -', JSON.stringify({ finished, half }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
