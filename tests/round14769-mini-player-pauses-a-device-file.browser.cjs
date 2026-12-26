// In music mode the docked mini player must really pause the device file: its play/pause chip toggles it and its close
// chip, which says "Close mini player and pause", leaves the file paused.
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
    await p.waitForTimeout(1200);
    // the dock's play/pause chip
    await p.evaluate(() => document.getElementById('miniPlay').click());
    await p.waitForTimeout(800);
    const afterPause = await state();
    assert.equal(afterPause.paused, true, 'the mini player play/pause chip pauses the device file: ' + JSON.stringify(afterPause));
    await p.evaluate(() => document.getElementById('miniPlay').click());
    await p.waitForTimeout(800);
    const afterPlay = await state();
    assert.equal(afterPlay.paused, false, 'and the same chip plays it again: ' + JSON.stringify(afterPlay));
    // the close chip promises a pause
    await p.evaluate(() => document.getElementById('miniClose').click());
    await p.waitForTimeout(900);
    const afterClose = await state();
    assert.equal(afterClose.paused, true, 'closing the mini player leaves the device file paused: ' + JSON.stringify(afterClose));
    console.log('ok: in music mode the mini player pauses and plays the device file, and closing it leaves the file paused');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
