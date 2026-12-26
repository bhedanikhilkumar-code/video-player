// Round 3352: hold a finger on the gesture pad and the video plays at 2x until you let go.
// The pad's label promises it ("Press and hold for 2x speed") and the logic has been there
// since round 206, but no test drove it with a real finger, so nothing caught a regression.
// This holds a real touch on the pad for 900ms and checks the boost comes on, then lets go
// and checks the speed goes back to 1x.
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
    s.listen(8566, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    // The hold only boosts while the video is playing, so the stub reports a playing state.
    await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
      status: 200, contentType: 'text/html',
      body: '<script>var n=0,t=setInterval(function(){'
        + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:30,duration:100,playerState:1}}),"*");'
        + 'if(++n>=6)clearInterval(t);},300);</script>'
    }));
    await p.goto(origin + '/?cb=3352', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3352b', { waitUntil: 'domcontentloaded' });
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
    await p.waitForTimeout(400);
    const read = () => p.evaluate(() => ({
      msg: document.getElementById('gpMsg').textContent,
      flash: document.getElementById('gpFlash').textContent,
      t: Number(document.getElementById('seek').value)
    }));
    const before = await read();
    const cdp = await c.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y, id: 1 }] });
    await p.waitForTimeout(900);
    const held = await read();
    assert.ok(/2x speed while held/.test(held.msg), 'holding a finger on the pad turns on the 2x boost (' + JSON.stringify(held) + ')');
    assert.ok(/2/.test(held.flash), 'and the pad shows the boosted speed (' + held.flash + ')');
    assert.equal(held.t, before.t, 'holding still does not seek (' + before.t + ' -> ' + held.t + ')');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
    const after = await read();
    assert.ok(/back to 1x/.test(after.msg), 'letting go puts the speed back to 1x (' + JSON.stringify(after) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a held finger on the pad gives 2x and letting go gives 1x back');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
