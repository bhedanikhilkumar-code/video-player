// Round 3341: the gesture pad really answers a finger on a phone screen.
// The pad's swipe (volume), double-tap (skip 10s) and hold (2x speed) only run when a
// video is loaded and the controls are open, and they listen for pointer events with
// pointer capture. A probe could not get pointer events to reach the pad, which would make
// the whole gesture surface dead on a phone, so this test drives it with real touch input
// on a 390x844 touch screen: it checks the pad is the element actually under the finger at
// that point (nothing overlays it), then swipes up for volume and double-taps the left half
// to skip back.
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
    s.listen(8546, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
      status: 200, contentType: 'text/html',
      body: '<script>var n=0,t=setInterval(function(){'
        + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:30,duration:100}}),"*");'
        + 'if(++n>=8)clearInterval(t);},300);</script>'
    }));
    await p.goto(origin + '/?cb=3341', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3341b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1200);
    const where = await p.evaluate(() => {
      const pad = document.getElementById('gesturePad');
      // Bring the pad near the top of the screen: the docked mini player floats over the
      // lower half, and the pad must not be tested underneath it.
      const pr = pad.getBoundingClientRect();
      window.scrollBy({ top: pr.top - 180, behavior: 'instant' });
      const r = pad.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      const cs = getComputedStyle(pad);
      return { x, y, w: Math.round(r.width), h: Math.round(r.height), insidePad: !!(hit && (hit === pad || pad.contains(hit))), underFinger: hit ? (hit.id || hit.className || hit.tagName) : null, touchAction: cs.touchAction, controlsHidden: document.getElementById('controls').hidden, vol: Number(document.getElementById('vol').value), t: Number(document.getElementById('seek').value) };
    });
    assert.equal(where.controlsHidden, false, 'the controls (and the pad) are open with a video loaded');
    assert.ok(where.w > 100 && where.h >= 90, 'the pad is laid out at a finger-sized height (' + JSON.stringify(where) + ')');
    assert.equal(where.insidePad, true, 'the pad itself is what sits under a finger at its centre, nothing overlays it (found ' + where.underFinger + ')');
    assert.equal(where.touchAction, 'none', 'the pad keeps the touch gesture for itself, so the page does not scroll and cancel the swipe (' + where.touchAction + ')');
    const cdp = await c.newCDPSession(p);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    // Real touch swipe up: the volume must rise.
    await touch('touchStart', where.x, where.y);
    await p.waitForTimeout(60);
    await touch('touchMove', where.x, where.y - 30);
    await touch('touchMove', where.x, where.y - 70);
    await p.waitForTimeout(60);
    await touch('touchEnd', where.x, where.y - 70);
    await p.waitForTimeout(400);
    const volAfter = await p.evaluate(() => Number(document.getElementById('vol').value));
    assert.ok(volAfter > where.vol, 'a real finger swipe up on the pad turns the volume up (' + where.vol + ' -> ' + volAfter + ')');
    // Real double-tap on the left half: skip back 10 seconds. The page settles after a
    // scroll, so the pad's position is read again right before each tap.
    await p.waitForTimeout(400);
    const half = await p.evaluate(() => { const r = document.getElementById('gesturePad').getBoundingClientRect(); return { x: r.left + r.width * 0.2, y: r.top + r.height / 2, t: Number(document.getElementById('seek').value) }; });
    await p.touchscreen.tap(half.x, half.y);
    await p.waitForTimeout(80);
    const half2 = await p.evaluate(() => { const r = document.getElementById('gesturePad').getBoundingClientRect(); return { x: r.left + r.width * 0.2, y: r.top + r.height / 2 }; });
    await p.touchscreen.tap(half2.x, half2.y);
    await p.waitForTimeout(500);
    const tAfter = await p.evaluate(() => Number(document.getElementById('seek').value));
    assert.ok(tAfter <= half.t - 5, 'a real double-tap on the left half skips back about 10 seconds (' + half.t + ' -> ' + tAfter + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the gesture pad answers real touch: on top, keeps the gesture, swipes the volume and double-taps to skip');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
