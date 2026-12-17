// Round 3324: on a phone, every field that opens the keyboard is at least 16px.
// iOS Safari magnifies the whole page when a text field smaller than 16px takes focus,
// and it does not zoom back out when the keyboard closes. The app's panel search boxes,
// date/time pickers, the lock password and the local link box all sat at 13-15px, so
// typing in any of them left the phone looking at a zoomed app. Touch screens now get
// 16px fields, so focusing one never zooms. This test reads the computed size of every
// text field on a 390x844 phone with a coarse pointer.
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
    s.listen(8539, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const boot = async u => { await p.goto(origin + '/' + u, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325); };
    await boot('?cb=3324');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await boot('?cb=3324b');
    const res = await p.evaluate(() => {
      const skip = ['checkbox', 'radio', 'range', 'file', 'color', 'button', 'submit', 'reset', 'hidden', 'image'];
      const small = [];
      let checked = 0;
      // Round 7550: selects were never swept. iOS magnifies the page for a focused form control
      // under 16px whether it opens the keyboard or a picker wheel, and the app's selects sat at
      // 13.3-15px - so opening any of them left the phone looking at a zoomed app, exactly the
      // damage this test exists to prevent. Every select on a phone is 16px too.
      document.querySelectorAll('input,textarea,select').forEach(el => {
        const t = (el.type || 'text').toLowerCase();
        if (el.tagName !== 'SELECT' && skip.indexOf(t) >= 0) return;
        checked++;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (!(fs >= 16)) small.push((el.id || String(el.className).slice(0, 18) || el.tagName.toLowerCase()) + ':' + fs);
      });
      return { coarse: matchMedia('(pointer:coarse)').matches, checked, small };
    });
    assert.equal(res.coarse, true, 'the test runs on a coarse-pointer phone screen');
    assert.ok(res.checked > 100, 'the page really has the text fields (' + res.checked + ')');
    assert.deepEqual(res.small, [], 'every field that opens the keyboard or a picker is 16px or more, so iOS does not zoom the page on focus (found ' + res.small.length + ' smaller: ' + res.small.slice(0, 12).join(', ') + ')');
    assert.deepEqual(errors, []);
    console.log('PASS every text field and select on a phone is 16px or more');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
