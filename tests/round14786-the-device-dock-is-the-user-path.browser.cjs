// The control a round drives has to be one the user can reach. The device file's mini player is lpMini447; the YouTube
// dock (#playerDock, #miniPlay / #miniClose) never opens for a file, so a guard that clicks those chips proves nothing.
// This guard proves reachability first, then the behaviour of the chip it found.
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
    await p.evaluate(() => document.getElementById('musicModeBtn').click());
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.scrollTo(0, 20000));
    await p.waitForTimeout(1400);
    const dock = await p.evaluate(() => {
      const vis = (id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { id, w: Math.round(r.width), h: Math.round(r.height), hidden: e.hidden, shown: r.width > 0 && r.height > 0 }; };
      const yt = document.getElementById('playerDock');
      return { back: vis('lpMiniBack447'), close: vis('lpMiniClose447'), ytOpen: yt ? yt.matches(':popover-open') : null };
    });
    assert.ok(dock.back && dock.back.shown, 'the device dock\'s Back to player chip is on the user path: ' + JSON.stringify(dock.back));
    assert.ok(dock.close && dock.close.shown, 'the device dock\'s close chip is on the user path: ' + JSON.stringify(dock.close));
    assert.equal(dock.ytOpen, false, 'the YouTube dock is not open for a device file, so its chips are not this path: ' + JSON.stringify(dock.ytOpen));
    const before = await p.evaluate(() => document.getElementById('lpVideo').paused);
    assert.equal(before, false, 'the file is playing before the chip is pressed');
    await p.evaluate(() => document.getElementById('lpMiniClose447').click());
    await p.waitForTimeout(800);
    const after = await p.evaluate(() => ({ paused: document.getElementById('lpVideo').paused, dock: !!document.getElementById('lpMiniClose447') }));
    assert.equal(after.paused, true, 'the chip the user can see pauses the file: ' + JSON.stringify(after));
    console.log('ok: the device file dock is the user path, its close chip is visible and it pauses the file');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
