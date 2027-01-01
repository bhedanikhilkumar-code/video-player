// Round 3332: a toast stays above the on-screen keyboard.
// The toast is fixed to the bottom edge of the screen, which is exactly where the keyboard
// sits. iOS does not shrink the layout viewport when the keyboard opens, so a note fired
// while typing ("Saved", "Added to the queue", an Undo offer) was rendered behind the
// keyboard and the user never saw it. The toast now measures the keyboard from the visual
// viewport and lifts itself by that height.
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
    s.listen(8544, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?cb=3332', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    // Pretend a 420px-tall keyboard is open, the way iOS reports it.
    await p.evaluate(() => {
      const vv = window.visualViewport;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => 424 });
      Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
      vv.dispatchEvent(new Event('resize'));
    });
    await p.waitForTimeout(200);
    await p.evaluate(() => { window.toast('Saved to your library', 5000); });
    // w8-guardrepair-sleep: wait for the note to be painted instead of sleeping 450 ms. On a loaded box the paint came
    // after the sleep and the guard reported a note that was up as not showing (opacity read under 0.9).
    await p.waitForFunction(()=>{const t=document.getElementById('vpToast');return !!t&&Number(getComputedStyle(t).opacity)>0.9;},null,{polling:100,timeout:8000}).catch(()=>{});
    const t = await p.evaluate(() => { const r = document.getElementById('vpToast').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), opacity: getComputedStyle(document.getElementById('vpToast')).opacity }; });
    assert.ok(Number(t.opacity) > 0.9, 'the toast is showing (' + JSON.stringify(t) + ')');
    assert.ok(t.bottom <= 424, 'the toast sits above a 420px keyboard instead of behind it (toast bottom ' + t.bottom + ')');
    // With the keyboard gone the note drops back to the bottom edge.
    await p.evaluate(() => {
      const vv = window.visualViewport;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight });
      vv.dispatchEvent(new Event('resize'));
      window.toast('Saved to your library', 5000);
    });
    await p.waitForTimeout(450);
    const after = await p.evaluate(() => { const r = document.getElementById('vpToast').getBoundingClientRect(); return { bottom: Math.round(r.bottom) }; });
    assert.ok(after.bottom > 780, 'without a keyboard the toast is back at the bottom edge (' + JSON.stringify(after) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a toast lifts above the on-screen keyboard and drops back when it closes');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
