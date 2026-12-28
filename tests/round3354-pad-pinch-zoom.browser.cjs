// Round 3354: a two-finger pinch on the gesture pad zooms the picture.
// The pad's spoken label names the gesture ("Pinch with two fingers to zoom the picture"),
// the logic has been there since round 264, and no test drove it with two real fingers.
// This pinches out on the pad and checks the zoom steps up, and that the pinch does not also
// skip or change the volume on its way through.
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
    s.listen(8568, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
        + 'parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:30,duration:100,playerState:1}}),"*");'
        + 'if(++n>=6)clearInterval(t);},300);</script>'
    }));
    await p.goto(origin + '/?cb=3354', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3354b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(2200);
    const pad = await p.evaluate(() => {
      const pr = document.getElementById('gesturePad').getBoundingClientRect();
      window.scrollBy({ top: pr.top - 180, behavior: 'instant' });
      const r = document.getElementById('gesturePad').getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width };
    });
    await p.waitForTimeout(400);
    const read = () => p.evaluate(() => ({
      zoom: Array.from(document.querySelectorAll('#zoomRow .zoom-chip')).map(c => [c.textContent.trim(), c.classList.contains('active')]),
      t: Number(document.getElementById('seek').value),
      vol: document.getElementById('vol') ? Number(document.getElementById('vol').value) : null,
      msg: document.getElementById('gpMsg').textContent
    }));
    const before = await read();
    assert.deepEqual(before.zoom.filter(z => z[1]).map(z => z[0]), ['100%'], 'the picture starts at 100%');
    // Two real fingers on the pad, moving apart.
    const cdp = await c.newCDPSession(p);
    const y = pad.top + 50, x1 = pad.left + 40, x2 = pad.left + 110;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y, id: 1 }, { x: x2, y, id: 2 }] });
    await p.waitForTimeout(60);
    for (const d of [10, 25, 45, 70]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 - d, y, id: 1 }, { x: x2 + d, y, id: 2 }] });
      await p.waitForTimeout(60);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(700);
    const after = await read();
    assert.notDeepEqual(after.zoom, before.zoom, 'pinching out on the pad zooms the picture (' + JSON.stringify(before.zoom) + ' -> ' + JSON.stringify(after.zoom) + ')');
    assert.ok(after.zoom.find(z => z[1]) && after.zoom.find(z => z[1])[0] !== '100%', 'and the zoom went up, not down (' + JSON.stringify(after.zoom) + ')');
    assert.equal(after.t, before.t, 'the pinch does not also skip (' + before.t + ' -> ' + after.t + ')');
    assert.equal(after.vol, before.vol, 'and does not change the volume (' + before.vol + ' -> ' + after.vol + ')');
    assert.equal(after.msg, '', 'and the pad does not claim a one-finger gesture it did not get (' + after.msg + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a two-finger pinch on the pad zooms the picture without skipping or changing volume');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
