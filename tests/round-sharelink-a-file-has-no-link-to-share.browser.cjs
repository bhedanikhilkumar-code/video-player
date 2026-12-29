// With a device file playing, the share panel must not tell the person to load a video - a file has no link to share, and it says so.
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
    const msg = () => p.evaluate(() => (document.getElementById('shareMsg') || {}).textContent || '');
    // nothing open: the old sentence is the true one
    await p.evaluate(() => document.getElementById('shareBtn').click());
    await p.waitForTimeout(500);
    const empty = await msg();
    assert.ok(/load a video first/i.test(empty), 'with nothing open it still asks for a video: ' + JSON.stringify(empty));
    // a device file playing
    require('./local-fixture.cjs')();
    await p.setInputFiles('#lpFile', '/tmp/clip-320x240.mp4');
    /* Round 16078 (w2): the load was waited out with a fixed 2200 ms, so on a busy box the picture was not decoded yet and
       the guard failed on its own setup - measured on the base: "a file is open: {src:true,h:0}", with the same file
       reaching its height a moment later. The wait is on the player now; the control stays, and the chip is pressed only
       once a real picture is on the element. */
    let playing = { src: false, h: 0 };
    for (let i = 0; i < 40 && !(playing.src && playing.h > 0); i++) {
      playing = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { src: !!(v && (v.currentSrc || v.src)), h: v ? v.videoHeight : 0 }; });
      if (!(playing.src && playing.h > 0)) await p.waitForTimeout(250);
    }
    assert.ok(playing.src && playing.h > 0, 'a file is open: ' + JSON.stringify(playing));
    await p.evaluate(() => document.getElementById('shareBtn').click());
    await p.waitForTimeout(600);
    const withFile = await msg();
    assert.ok(!/load a video first/i.test(withFile), 'with a file open it does not ask for a video: ' + JSON.stringify(withFile));
    assert.ok(/youtube link/i.test(withFile) && /file on this device/i.test(withFile), 'it says a device file has no link to share: ' + JSON.stringify(withFile));
    console.log('round-sharelink ok: empty ' + JSON.stringify(empty) + ' file ' + JSON.stringify(withFile));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-sharelink FAIL: ' + (e && e.message)); process.exit(1); });
