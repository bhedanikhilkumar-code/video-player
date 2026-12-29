// Round 3355: while touch is locked, the lock covers the docked mini player, and the pill it
// tells you to hold can actually be held.
// The docked mini player and the toasts are popovers, and a popover paints above any z-index,
// so the lock veil (z-index 99990) sat under them: the dock floated over the hold-to-unlock
// pill and its buttons still took pocket taps while the screen was "locked". The veil now
// joins the top layer, and the lock's own toast sits above the pill instead of on it.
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
    s.listen(8569, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
    await p.goto(origin + '/?cb=3355', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3355b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(2400);
    // Lock from the controls, with the mini player docked over the bottom of the screen.
    await p.evaluate(() => document.getElementById('lockBtn').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.waitForTimeout(400);
    await p.click('#lockBtn');
    await p.waitForSelector('.vp-lock-pill', { timeout: 4000 });
    await p.waitForTimeout(300);
    const state = await p.evaluate(() => {
      const veil = document.querySelector('.vp-lock-veil');
      const vr = veil.getBoundingClientRect();
      const pr = document.querySelector('.vp-lock-pill').getBoundingClientRect();
      const topAtPill = document.elementsFromPoint(pr.left + pr.width / 2, pr.top + pr.height / 2)[0];
      const mp = document.getElementById('miniPlay');
      let miniPlayTop = null;
      if (mp) { const mr = mp.getBoundingClientRect(); const e2 = document.elementsFromPoint(mr.left + mr.width / 2, mr.top + mr.height / 2)[0]; miniPlayTop = e2 ? (e2.id || String(e2.className) || e2.tagName) : null; }
      return {
        veil: [Math.round(vr.width), Math.round(vr.height)],
        docked: !!document.querySelector('#playerDock.is-mini'),
        topAtPill: topAtPill ? (topAtPill.id || String(topAtPill.className) || topAtPill.tagName) : null,
        miniPlayTop: miniPlayTop,
        pill: [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)]
      };
    });
    assert.ok(state.docked, 'the mini player is docked over the bottom of the screen while the lock is on');
    assert.equal(state.veil[0], 390, 'the lock covers the width of the screen (' + state.veil[0] + ')');
    assert.ok(/lk-txt|vp-lock-pill/.test(state.topAtPill || ''), 'the hold-to-unlock pill is on top of everything at its own spot, not under the dock or the toast (top element there: ' + state.topAtPill + ')');
    assert.equal(state.miniPlayTop, 'vp-lock-veil', 'and the mini player play button is under the lock, so a pocket tap cannot press it (top element there: ' + state.miniPlayTop + ')');
    // Hold the pill with a real finger: 1.5 seconds of hold unlocks.
    const cdp = await c.newCDPSession(p);
    const cx = state.pill[0] + state.pill[2] / 2, cy = state.pill[1] + state.pill[3] / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
    await p.waitForTimeout(1900);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => ({
      veil: !!document.querySelector('.vp-lock-veil'),
      pressed: document.getElementById('lockBtn').getAttribute('aria-pressed')
    }));
    assert.equal(after.veil, false, 'holding the pill with a real finger unlocks the screen');
    assert.equal(after.pressed, 'false', 'and the Lock touch chip shows it is off again');
    assert.deepEqual(errors, []);
    console.log('PASS the lock covers the docked mini player, and holding the pill unlocks');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
