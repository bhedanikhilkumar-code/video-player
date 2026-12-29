// Round 3357: the search scope chips are finger-sized on a phone.
// "Search in: All / Queue / Playlists ..." was 36px tall on a phone, under the 44px a finger
// needs, while every other chip in the app is 44px. They keep their compact look and get the
// full height on phone widths, and a real touch on one still switches the scope.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const s = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  // Two lanes can run this test at the same time: the server is pinned to IPv4 loopback, it
  // takes the fixed port when that is free and otherwise asks the kernel for one, and the test
  // routes on the port actually bound - a parallel run is then never a false red on EADDRINUSE
  // (vp-free-port).
  const origin = await new Promise((res, rej) => {
    const done = () => res('http://127.0.0.1:' + s.address().port);
    const bad = e => { if (e && e.code === 'EADDRINUSE') { s.removeListener('error', bad); s.listen(0, '127.0.0.1', done); } else rej(e); };
    s.once('error', bad);
    s.listen(8572, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route('**/*', r => r.request().url().includes('youtube-nocookie.com/embed/')
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>frame</title>' })
      : r.continue());
    await p.goto(origin + '/?cb=3357', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3357b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    await p.evaluate(() => document.getElementById('libScope').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.waitForTimeout(400);
    const chips = () => p.evaluate(() => Array.from(document.querySelectorAll('#libScope .chip')).map(c => {
      const r = c.getBoundingClientRect();
      return { txt: c.textContent.trim(), x: r.left, y: r.top, w: Math.round(r.width), h: Math.round(r.height), on: c.getAttribute('aria-pressed') === 'true', right: Math.round(r.right) };
    }));
    const before = await chips();
    assert.ok(before.length >= 6, 'the scope row is on screen with its chips (' + before.length + ')');
    const small = before.filter(c => c.h < 44);
    assert.deepEqual(small.map(c => c.txt + ' ' + c.h + 'px'), [], 'every scope chip is at least 44px tall for a finger');
    const over = before.filter(c => c.right > 390);
    assert.deepEqual(over.map(c => c.txt), [], 'and none of them runs off the side of the phone');
    const target = before.find(c => c.txt === 'Playlists');
    await p.touchscreen.tap(target.x + target.w / 2, target.y + target.h / 2);
    await p.waitForTimeout(600);
    const after = await chips();
    assert.equal(after.find(c => c.txt === 'Playlists').on, true, 'a real touch on the chip switches the scope to Playlists');
    assert.equal(after.filter(c => c.on).length, 1, 'and only one scope is on at a time');
    assert.deepEqual(errors, []);
    console.log('PASS the search scope chips are 44px tall on a phone and a real touch switches the scope');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
