// Round 3353: the pad's message line is there before it speaks, so the page does not jump.
// #gpMsg is empty until the pad answers a gesture; the first tap grew it by 21px and pushed
// everything below the pad down while the finger was still tapping. The line now holds its
// height from load, empty, and fills with the message when there is one.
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
    s.listen(8567, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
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
    await p.goto(origin + '/?cb=3353', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3353b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(2200);
    const at = await p.evaluate(() => {
      const pr = document.getElementById('gesturePad').getBoundingClientRect();
      window.scrollBy({ top: pr.top - 180, behavior: 'instant' });
      const r = document.getElementById('gesturePad').getBoundingClientRect();
      return { x: r.left + r.width * 0.2, y: r.top + 40 };
    });
    await p.waitForTimeout(400);
    // Round 13388 (w17): the "before" measurement was taken while the transport panel was still unrendered - its
    // cards report a box with an empty innerText, and they settle 34 px smaller each (68 px together) on their own within
    // about 2.5 s of load, with no message and no tap. Measured: at 2.5 s before the first tap, nextTop is already the
    // value this guard called "after" (1049), so the move it blamed on the message line was the panel settling. It waits
    // for the panel it is going to measure, then measures.
    await p.waitForFunction(() => {
      const c = document.getElementById('picture266');
      return !!c && (c.innerText || '').trim().length > 0;
    }, null, { timeout: 15000 });
    await p.waitForTimeout(400);
    const geo = () => p.evaluate(() => {
      const card = document.getElementById('ctl-gestures');
      const next = card.nextElementSibling;
      const msg = document.getElementById('gpMsg');
      return {
        msgH: Math.round(msg.getBoundingClientRect().height),
        msgTxt: msg.textContent,
        cardH: Math.round(card.getBoundingClientRect().height),
        nextTop: next ? Math.round(next.getBoundingClientRect().top) : null,
        t: Number(document.getElementById('seek').value)
      };
    });
    const before = await geo();
    assert.ok(before.msgH > 0, 'the message line holds its height before the pad has said anything (height ' + before.msgH + ')');
    assert.equal(before.msgTxt, '', 'and it is honestly empty, not filler');
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(80);
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(700);
    const after = await geo();
    assert.ok(after.t <= before.t - 5, 'the double-tap still skips (' + before.t + ' -> ' + after.t + ')');
    assert.ok(after.msgTxt.length > 0, 'and the pad says where it went (' + after.msgTxt + ')');
    assert.equal(after.cardH, before.cardH, 'the pad card keeps its height when the message appears (' + before.cardH + ' -> ' + after.cardH + ')');
    assert.equal(after.nextTop, before.nextTop, 'and the card under it does not move (' + before.nextTop + ' -> ' + after.nextTop + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the pad message line is reserved, and the first tap moves nothing below the pad');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
