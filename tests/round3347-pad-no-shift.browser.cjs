// Round 3347: revealing the "Often used" bar no longer moves the gesture pad under the finger.
// The bar sits at the top of the controls grid and only appears once a control has been
// used. While it was display:none it took no room, so the first tap that revealed it pulled
// everything below it - the gesture pad included - down 68px (48px bar + its 8px margin + the
// grid's 12px gap) in the middle of the gesture. A double-tap's second tap then landed where
// the pad used to be and did nothing. The bar now keeps its row reserved while hidden, so
// revealing it moves nothing, and a double-tap at a fixed point skips.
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
    s.listen(8560, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
    await p.goto(origin + '/?cb=3347', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3347b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1200);
    const snap = () => p.evaluate(() => {
      const pad = document.getElementById('gesturePad').getBoundingClientRect();
      const bar = document.getElementById('favCtlBar');
      const br = bar.getBoundingClientRect();
      const controls = Array.from(document.getElementById('controls').children).map(el => (el.id || String(el.className).slice(0, 20)) + '@' + Math.round(el.getBoundingClientRect().top));
      return { padTop: Math.round(pad.top), scrollY: Math.round(window.scrollY), barHidden: bar.hidden, barTop: Math.round(br.top), barH: Math.round(br.height), controls, seek: Number(document.getElementById('seek').value) };
    });
    await p.evaluate(() => { const pad = document.getElementById('gesturePad'); const pr = pad.getBoundingClientRect(); window.scrollBy({ top: pr.top - 180, behavior: 'instant' }); });
    await p.waitForTimeout(400);
    const before = await snap();
    assert.equal(before.barHidden, true, 'the Often-used bar starts hidden');
    const at = await p.evaluate(() => { const r = document.getElementById('gesturePad').getBoundingClientRect(); return { x: r.left + r.width * 0.2, y: r.top + 40 }; });
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(500);
    const after = await snap();
    assert.equal(after.barHidden, false, 'the tap reveals the Often-used bar (so this is the moment that used to shift the page)');
    assert.ok(Math.abs(after.padTop - before.padTop) <= 1, 'the gesture pad does not move when the bar appears (' + before.padTop + ' -> ' + after.padTop + ')');
    assert.ok(Math.abs(after.scrollY - before.scrollY) <= 1, 'and the page does not scroll (' + before.scrollY + ' -> ' + after.scrollY + ')');
    assert.equal(after.barH, before.barH, 'the bar takes the same room hidden and shown (' + before.barH + ' -> ' + after.barH + ')');
    assert.deepEqual(after.controls, before.controls, 'nothing else in the controls section jumped either');
    // The real complaint: two taps at one fixed point skip.
    await p.waitForTimeout(600);
    const t0 = await p.evaluate(() => Number(document.getElementById('seek').value));
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(80);
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(500);
    const t1 = await p.evaluate(() => Number(document.getElementById('seek').value));
    assert.ok(t1 <= t0 - 5, 'two taps at the same fixed point skip back about 10 seconds (' + t0 + ' -> ' + t1 + ')');
    assert.deepEqual(errors, []);
    console.log('PASS revealing the Often-used bar moves nothing and a fixed-point double-tap skips');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
