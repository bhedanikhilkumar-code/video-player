// Round 3330: a toast does not land on top of the add-to-home-screen card.
// On an iPhone the add-to-home-screen card is a bottom sheet pinned to the bottom of the
// screen, and toasts are fixed to the same bottom edge with a much higher z-index. Any
// message that fired while the card was up ("Saved to your library", "Added to the queue")
// covered the card's own Not now / Got it buttons, so the card looked broken exactly when
// the app was asking the user to add it. The toast now lifts above the card by the card's
// own measured height while it is showing.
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
    s.listen(8542, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?a2hs=1', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    // The card is forced by ?a2hs=1 and slides in 800ms after load.
    await p.waitForFunction(() => { const el = document.getElementById('a2hs'); return el && el.classList.contains('show'); }, { timeout: 6000 });
    await p.waitForTimeout(500);
    const card = await p.evaluate(() => { const r = document.getElementById('a2hs').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; });
    assert.ok(card.h > 100 && card.bottom > 700, 'the add-to-home-screen card is laid out at the bottom of the screen (' + JSON.stringify(card) + ')');
    await p.evaluate(() => { window.toast('Saved to your library', 5000); });
    await p.waitForTimeout(450);
    const toast = await p.evaluate(() => { const r = document.getElementById('vpToast').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), opacity: getComputedStyle(document.getElementById('vpToast')).opacity }; });
    assert.ok(Number(toast.opacity) > 0.9, 'the toast is showing (' + JSON.stringify(toast) + ')');
    assert.ok(toast.bottom <= card.top, 'the toast sits above the card instead of covering its buttons (toast bottom ' + toast.bottom + ', card top ' + card.top + ')');
    // With the card gone the toast returns to the bottom edge.
    await p.evaluate(() => { document.querySelector('#a2hs button[data-a="ok"]').click(); });
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => { const r = document.getElementById('vpToast').getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: window.innerHeight }; });
    assert.ok(after.bottom > card.top, 'once the card is dismissed the toast comes back down (' + JSON.stringify(after) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a toast sits above the add-to-home-screen card and drops back when it closes');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
