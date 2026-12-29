// Round 3348: three taps on the gesture pad turn Cinema mode on, as the app promises.
// The listener has been there since round 308, but the pad jumped 172px the moment the second
// tap skipped (fixed in round 3350), so a finger tapping the same spot never reached it with
// three taps. With the pad holding still the gesture fires, and it now puts back the 10 second
// skip the second tap made instead of moving the video as well.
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
    s.listen(8563, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
    await p.goto(origin + '/?cb=3348', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3348b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(2200);
    // Put the pad at a fixed spot once, then tap where the pad actually is.
    await p.evaluate(() => {
      const pr = document.getElementById('gesturePad').getBoundingClientRect();
      window.scrollBy({ top: pr.top - 180, behavior: 'instant' });
    });
    await p.waitForTimeout(400);
    const point = () => p.evaluate(() => {
      const r = document.getElementById('gesturePad').getBoundingClientRect();
      return { x: r.left + r.width * 0.2, y: r.top + 40, top: Math.round(r.top) };
    });
    const read = () => p.evaluate(() => ({
      t: Number(document.getElementById('seek').value),
      cinema: document.documentElement.classList.contains('cinema-on'),
      veil: Number(getComputedStyle(document.getElementById('cinemaVeil')).opacity),
      msg: document.getElementById('gpMsg').textContent,
      top: Math.round(document.getElementById('gesturePad').getBoundingClientRect().top)
    }));
    const tapAt = async (a, n, gap) => {
      for (let i = 0; i < n; i++) { await p.touchscreen.tap(a.x, a.y); if (i < n - 1) await p.waitForTimeout(gap); }
    };
    const start = await read();
    // Two taps: skip back, Cinema mode stays off (and the pad stays where it is).
    const a1 = await point();
    await tapAt(a1, 2, 80);
    await p.waitForTimeout(900);
    const two = await read();
    assert.ok(two.t <= start.t - 5, 'two taps still skip back (' + start.t + ' -> ' + two.t + ')');
    assert.equal(two.cinema, false, 'two taps do not turn Cinema mode on');
    // Three taps: Cinema mode on, and the skip the second tap made is put back.
    const a2 = await point();
    const before3 = (await read()).t;
    await tapAt(a2, 3, 80);
    await p.waitForTimeout(700);
    const three = await read();
    assert.equal(three.cinema, true, 'three taps on the pad turn Cinema mode on, as the help list and the pad label promise (' + JSON.stringify(three) + ')');
    assert.ok(three.veil > 0.5, 'and the veil is up, not closed again by the click that came with the tap (' + three.veil + ')');
    assert.ok(Math.abs(three.t - before3) <= 3, 'the skip the second tap made is put back, so the gesture does not also move the video (' + before3 + ' -> ' + three.t + ')');
    // The dark area still leaves Cinema mode.
    await p.evaluate(() => { document.getElementById('cinemaVeil').click(); });
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('cinema-on')), false, 'tapping the dark area still leaves Cinema mode');
    assert.deepEqual(errors, []);
    console.log('PASS three taps on the pad turn Cinema mode on, give the skip back, and the veil stays up');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
