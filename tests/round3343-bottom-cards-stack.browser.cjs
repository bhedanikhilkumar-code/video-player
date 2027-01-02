// Round 3343: the bottom cards stack instead of covering each other.
// The add-to-home-screen sheet, the reminder-due card and the guest bar are all pinned to
// the bottom of the screen. When the sheet was up, a reminder that came due (or the guest
// bar) landed on top of it and covered the sheet's own Not now / Got it row, so the card
// asking the user to install the app had buttons that could not be pressed. The two cards
// now stack above the sheet by its measured height while it is showing.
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
    s.listen(8552, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await c.addInitScript(() => { try { localStorage.setItem('vp-tour.v1','1'); } catch (e) {} });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?a2hs=1', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForFunction(() => { const el = document.getElementById('a2hs'); return el && el.classList.contains('show'); }, null, { timeout: 6000 });
    await p.waitForTimeout(500);
    const res = await p.evaluate(() => {
      const sheet = document.getElementById('a2hs').getBoundingClientRect();
      const due = document.createElement('div');
      due.id = 'remDue517';
      due.innerHTML = '<div>Reminder: stretch</div><div class="rem-row"><button type="button">Snooze</button><button type="button">Done</button></div>';
      document.body.appendChild(due);
      const bar = document.createElement('div');
      bar.className = 'guestbar339';
      bar.innerHTML = '<span>You are browsing as a guest.</span><button type="button" class="chip">Sign in</button>';
      document.body.appendChild(bar);
      const dr = due.getBoundingClientRect(), br = bar.getBoundingClientRect();
      return {
        sheet: { top: Math.round(sheet.top), bottom: Math.round(sheet.bottom) },
        due: { top: Math.round(dr.top), bottom: Math.round(dr.bottom) },
        bar: { top: Math.round(br.top), bottom: Math.round(br.bottom) }
      };
    });
    assert.ok(res.due.top > 0 && res.due.bottom <= 844, 'the reminder card is laid out on screen (' + JSON.stringify(res) + ')');
    assert.ok(res.due.bottom <= res.sheet.top, 'a reminder that comes due while the add-to-home-screen sheet is up sits above it, not over its buttons (reminder bottom ' + res.due.bottom + ', sheet top ' + res.sheet.top + ')');
    assert.ok(res.bar.bottom <= res.sheet.top, 'the guest bar also stacks above the sheet (bar bottom ' + res.bar.bottom + ', sheet top ' + res.sheet.top + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the reminder card and the guest bar stack above the add-to-home-screen sheet');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
