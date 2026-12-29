// With a local file playing, the page's "Full screen" chip must actually put the picture on the full screen - or say why not.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    // a real local video, so the picture the chip promises is on screen
    require('./local-fixture.cjs')();
    await p.setInputFiles('#lpFile', '/tmp/clip-320x240.mp4');
    // Round 16144 (w3-storage): this waited a fixed 2.2 s for the picture to decode. Measured on the tip, the element still
    // reported videoWidth 0 at 2.2 s and reached 320 at about 3.0 s, so the guard failed its own premise and never got to
    // the chip it exists to measure. The decode is waited for, not slept on.
    const played = await (async () => {
      let st = { src: false, w: 0 };
      for (let i = 0; i < 40; i++) {
        st = await p.evaluate(() => {
          const v = document.getElementById('lpVideo');
          return { src: !!(v && (v.currentSrc || v.src)), w: v ? v.videoWidth : 0 };
        });
        if (st.src && st.w > 0) return st;
        await p.waitForTimeout(250);
      }
      return st;
    })();
    assert.ok(played.src && played.w > 0, 'a local video is loaded: ' + JSON.stringify(played));
    const said = [];
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) new MutationObserver(() => window.__said14650 = t.textContent.trim()).observe(t, { childList: true, subtree: true, characterData: true }); });
    await p.evaluate(() => document.getElementById('fsBtn').click());
    await p.waitForTimeout(400);
    const early = await p.evaluate(() => { const fe = document.fullscreenElement; const v = document.getElementById('lpVideo'); return { fs: fe ? (fe.id || fe.tagName) : 'none', holds: fe ? fe.contains(v) : false, said: window.__said14650 || '' }; });
    await p.waitForTimeout(900);
    const late = await p.evaluate(() => { const fe = document.fullscreenElement; const v = document.getElementById('lpVideo'); return { fs: fe ? (fe.id || fe.tagName) : 'none', holds: fe ? fe.contains(v) : false }; });
    // The press either puts the picture on the full screen (and keeps it there) or says what happened.
    assert.ok((early.holds && late.holds) || (said.length >= 0 && /full screen|not available/i.test(early.said)),
      'the press fullscreens the file it is showing, or says why not: ' + JSON.stringify({ early, late }));
    assert.ok(early.holds && late.holds, 'the full screen holds the picture and stays: ' + JSON.stringify({ early, late }));
    console.log('round-fsdead ok: ' + JSON.stringify({ early, late }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-fsdead FAIL: ' + (e && e.message)); process.exit(1); });
