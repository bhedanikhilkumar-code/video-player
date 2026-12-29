// Round 3331: pulling down at the top of the page no longer reloads the app.
// The page is a long scroll with the player pinned at the top of it. On a phone, dragging
// down while already at the top is the browser's own pull-to-refresh gesture, so a small
// over-scroll - easy to do by accident while reaching for the top bar - reloaded the whole
// app and threw away the queue and the playback position. The root scroller now keeps its
// overscroll to itself, so the gesture does nothing instead of reloading.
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
    s.listen(8543, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?cb=3331', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    const res = await p.evaluate(() => {
      const rootCs = getComputedStyle(document.documentElement);
      const before = window.scrollY;
      window.scrollTo({ top: 600, behavior: 'instant' });
      const scrolled = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
      return { y: rootCs.overscrollBehaviorY, scrolled, before };
    });
    assert.ok(res.scrolled > 400, 'the page still scrolls normally (' + JSON.stringify(res) + ')');
    assert.notEqual(res.y, 'auto', 'the root scroller does not hand a downward over-scroll to the browser, so pulling past the top cannot trigger a pull-to-refresh reload (' + res.y + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a downward over-scroll at the top stays with the page instead of reloading the app');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
