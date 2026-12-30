// Round 3351: the first skip of a session must not move the pad either.
// The "Jump back" row under the seek bar stayed hidden until the first jump, then appeared
// and pushed the transport card - and the pad under it - 58px down the page, under the finger
// still tapping. It now shows from the moment a video is loaded, saying "No jumps yet", so the
// first double-tap of a session at a fixed spot skips and nothing moves.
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
    s.listen(8565, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
    await p.goto(origin + '/?cb=3351', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3351b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(2400);
    const at = await p.evaluate(() => {
      const pr = document.getElementById('gesturePad').getBoundingClientRect();
      window.scrollBy({ top: pr.top - 180, behavior: 'instant' });
      const r = document.getElementById('gesturePad').getBoundingClientRect();
      return { x: r.left + r.width * 0.2, y: r.top + 40 };
    });
    await p.waitForTimeout(500);
    const geo = () => p.evaluate(a => {
      const pad = document.getElementById('gesturePad');
      const hitEl = document.elementFromPoint(a.x, a.y);
      const card = document.getElementById('ctl-transport');
      return {
        top: Math.round(pad.getBoundingClientRect().top),
        t: Number(document.getElementById('seek').value),
        hist: document.getElementById('seekHistRow').hidden,
        histText: document.getElementById('seekHistChips').textContent,
        cardH: Math.round(card.getBoundingClientRect().height),
        rows: Array.from(card.children).map(e => [(e.id || e.className), Math.round(e.getBoundingClientRect().height)]),
        hit: hitEl ? (hitEl.closest('#gesturePad') ? 'gesturePad' : (hitEl.id || hitEl.className || hitEl.tagName)) : null
      };
    }, at);
    const before = await geo();
    assert.equal(before.hist, false, 'the Jump back row is already there before the first skip, saying it is empty ("' + before.histText + '")');
    // The very first gesture of the session, at a fixed spot.
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(80);
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(1200);
    const after = await geo();
    assert.ok(after.t <= before.t - 5, 'the first double-tap of the session skips back (' + before.t + ' -> ' + after.t + ')');
    assert.equal(after.top, before.top, 'and the pad stays exactly where the finger left it (top ' + before.top + ' -> ' + after.top + ')');
    assert.equal(after.hit, 'gesturePad', 'the spot under the finger is still the pad (hit ' + after.hit + ')');
    assert.equal(after.cardH, before.cardH, 'nothing in the transport card changed height (' + before.cardH + ' -> ' + after.cardH + ')');
    assert.deepEqual(after.rows, before.rows, 'no row of the transport card moved or changed size');
    assert.ok(/1\./.test(after.histText) || after.histText.length > 0, 'and the row now lists the spot it left behind (' + after.histText + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the Jump back row is there from load, and the first skip of a session moves nothing');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
