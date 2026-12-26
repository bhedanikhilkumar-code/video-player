// In music mode the docked mini player must really pause the device file. Round 14786 measured that the dock a device
// file gets is lpMini447 (#lpViewWrap + .lpMiniBar447), and that bar carries two chips - "Back to player" and
// "Close mini player and pause" - with no play/pause chip at all (that one belongs to the YouTube dock, which opens
// only when the YouTube iframe exists). This guard drives the chips the user can see, and proves reachability first.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
require('./local-fixture.cjs')();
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
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 5; v.play().catch(() => {}); });
    await p.waitForTimeout(900);
    const state = () => p.evaluate(() => { const v = document.getElementById('lpVideo'); return { paused: v.paused, t: v.currentTime, src: !!v.currentSrc }; });
    const playing = await state();
    assert.ok(playing.src && !playing.paused, 'a device file is playing: ' + JSON.stringify(playing));
    await p.evaluate(() => document.getElementById('musicModeBtn').click());
    await p.waitForTimeout(800);
    // the file's dock appears when the player scrolls out of view - scroll it away and let the dock settle
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    // reachability first: the device dock is docked, and its bar carries a real, visible rect
    const dock = await p.evaluate(() => {
      const wrap = document.getElementById('lpViewWrap'), bar = document.querySelector('.lpMiniBar447');
      const close = document.getElementById('lpMiniClose447'), back = document.getElementById('lpMiniBack447');
      const r = close ? close.getBoundingClientRect() : null;
      return { docked: !!(wrap && wrap.classList.contains('lpMini447')), bar: !!bar,
        close: !!close, closeRect: r ? [Math.round(r.width), Math.round(r.height)] : null,
        closeLabel: close ? close.getAttribute('aria-label') : '', back: !!back };
    });
    assert.ok(dock.docked && dock.bar, 'the device file gets its own docked mini player: ' + JSON.stringify(dock));
    assert.ok(dock.close && dock.closeRect && dock.closeRect[0] > 20 && dock.closeRect[1] > 20,
      'the close chip is on the user path with a real rect: ' + JSON.stringify(dock));
    assert.equal(dock.closeLabel, 'Close mini player and pause', 'the chip names what it does: ' + dock.closeLabel);
    assert.equal(dock.back, true, 'the bar carries the back chip beside it');
    const before = await state();
    await p.evaluate(() => document.getElementById('lpMiniClose447').click());
    await p.waitForTimeout(900);
    const afterClose = await state();
    assert.equal(afterClose.paused, true, 'the close chip, which says "Close mini player and pause", leaves the device file paused: ' + JSON.stringify({ before, afterClose }));
    console.log('ok: the device dock\'s close chip, which says "Close mini player and pause", leaves the device file paused');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
