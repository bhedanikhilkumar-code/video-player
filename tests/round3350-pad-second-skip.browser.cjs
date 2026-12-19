// Round 3350: a skip on the gesture pad must not move the pad out from under the finger.
// The Undo-jump bar sits in the card above the pad. Every pad skip armed it, so it appeared
// and pushed the pad 172px down the page while the finger was still tapping: the next tap
// landed on the Undo chip and undid the skip. Two double-taps in a row now skip twice, and
// nothing appears above the pad to move it.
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
    s.listen(8564, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
        + 'if(++n>=6)clearInterval(t);},300);</script>'
    }));
    await p.goto(origin + '/?cb=3350', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3350b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, { timeout: 9000 });
    // Let the stubbed player stop reporting, so the time the test sees is only what the pad did.
    await p.waitForTimeout(2200);
    const spot = async () => p.evaluate(() => {
      const pad = document.getElementById('gesturePad');
      const pr = pad.getBoundingClientRect();
      window.scrollBy({ top: pr.top - 180, behavior: 'instant' });
      const r = pad.getBoundingClientRect();
      return { x: r.left + r.width * 0.2, y: r.top + 40, top: Math.round(r.top) };
    });
    const at = await spot();
    await p.waitForTimeout(400);
    const tapTwice = async () => { await p.touchscreen.tap(at.x, at.y); await p.waitForTimeout(80); await p.touchscreen.tap(at.x, at.y); };
    const state = () => p.evaluate(a => {
      const pad = document.getElementById('gesturePad');
      const hitEl = document.elementFromPoint(a.x, a.y);
      return {
        top: Math.round(pad.getBoundingClientRect().top),
        t: Number(document.getElementById('seek').value),
        undoBarHidden: document.getElementById('undoSeekWrap').hidden,
        hit: hitEl ? (hitEl.closest('#gesturePad') ? 'gesturePad' : (hitEl.id || hitEl.className || hitEl.tagName)) : null
      };
    }, at);
    const before = await state();
    // First double-tap. It also brings up the seek-history row in the transport card above
    // (a one-time appearance), so let the page settle before the measurement that matters.
    await tapTwice();
    await p.waitForTimeout(900);
    const one = await state();
    assert.ok(one.t <= before.t - 5, 'the first double-tap skips back (' + before.t + ' -> ' + one.t + ')');
    assert.equal(one.undoBarHidden, true, 'a pad skip does not arm the Undo-jump bar: that bar sits in the card above the pad and dropped it 172px under the finger, so the next tap undid the skip (the pad says where it went and the opposite gesture goes back)');
    // Second double-tap, on the pad where it now is (no scrolling between the pairs, so the
    // taps are the only thing happening).
    const at2 = await p.evaluate(() => {
      const r = document.getElementById('gesturePad').getBoundingClientRect();
      return { x: r.left + r.width * 0.2, y: r.top + 40 };
    });
    await p.waitForTimeout(300);
    const base2 = await p.evaluate(a => ({
      top: Math.round(document.getElementById('gesturePad').getBoundingClientRect().top),
      t: Number(document.getElementById('seek').value),
      undoBarHidden: document.getElementById('undoSeekWrap').hidden
    }), at2);
    await p.touchscreen.tap(at2.x, at2.y);
    await p.waitForTimeout(150);
    await p.touchscreen.tap(at2.x, at2.y);
    await p.waitForTimeout(600);
    const two = await p.evaluate(a => {
      const hitEl = document.elementFromPoint(a.x, a.y);
      return {
        top: Math.round(document.getElementById('gesturePad').getBoundingClientRect().top),
        t: Number(document.getElementById('seek').value),
        undoBarHidden: document.getElementById('undoSeekWrap').hidden,
        hit: hitEl ? (hitEl.closest('#gesturePad') ? 'gesturePad' : (hitEl.id || hitEl.className || hitEl.tagName)) : null
      };
    }, at2);
    assert.ok(two.t <= base2.t - 5, 'a second double-tap skips again (' + base2.t + ' -> ' + two.t + ')');
    assert.equal(two.top, base2.top, 'and the pad does not move while it is being tapped (top ' + base2.top + ' -> ' + two.top + ')');
    assert.equal(two.hit, 'gesturePad', 'the spot under the finger is still the pad, not something that appeared above it (hit ' + two.hit + ')');
    assert.equal(two.undoBarHidden, true, 'and no Undo bar is armed by the second skip either');
    assert.deepEqual(errors, []);
    console.log('PASS pad skips arm no Undo bar; two double-taps in a row skip twice and the pad does not move');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
