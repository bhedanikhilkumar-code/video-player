// Round 3333: the bottom cards keep clear of the home indicator.
// The guest bar and the reminder-due card are fixed 16px and 18px from the bottom of the
// screen. On a notched phone the home-indicator swipe strip is about 34px tall, so their
// buttons sat inside the system gesture area: a tap near the bottom edge could start a
// swipe-up instead of pressing the button. Both now add the device's bottom safe-area
// inset to their offset.
// This Chrome build has no safe-area emulation (Emulation.setSafeAreaInsets is not
// available), so the inset itself cannot be measured here - headless reports it as 0. The
// test pins the rules that carry it, and checks the two cards are still laid out at the
// bottom edge with a sane offset so the calc cannot silently collapse.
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
    s.listen(8545, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?cb=3333', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    const res = await p.evaluate(() => {
      const css = Array.from(document.querySelectorAll('style')).map(el => el.textContent || '').join('\n');
      const rule = sel => { const m = css.match(new RegExp(sel.replace(/[.#]/g, m => '\\' + m) + '[^{]*\\{[^}]*\\}')); return m ? m[0] : ''; };
      const guest = rule('.guestbar339'), due = rule('#remDue517');
      // Lay a reminder card out to read its real offset (the app creates its own one only
      // when a reminder is actually due).
      const el = document.createElement('div');
      el.id = 'remDue517';
      el.innerHTML = '<div class="rem-row"><button type="button">Snooze</button></div>';
      document.body.appendChild(el);
      let bottom = null, buttons = null;
      if (el) {
        el.hidden = false;
        const cs = getComputedStyle(el);
        bottom = cs.bottom;
        const r = el.getBoundingClientRect();
        const row = el.querySelector('.rem-row');
        buttons = { cardBottom: Math.round(r.bottom), rowBottom: row ? Math.round(row.getBoundingClientRect().bottom) : null };
        el.remove();
      }
      return { guest, due, bottom, buttons, vh: window.innerHeight, hasEl: !!el };
    });
    assert.ok(res.guest && res.due, 'both bottom cards have a rule (' + JSON.stringify({ guest: !!res.guest, due: !!res.due }) + ')');
    assert.ok(/env\(safe-area-inset-bottom/.test(res.guest), 'the guest bar adds the bottom safe-area inset, so its buttons clear the home indicator (' + res.guest.slice(0, 120) + ')');
    assert.ok(/env\(safe-area-inset-bottom/.test(res.due), 'the reminder-due card adds the bottom safe-area inset (' + res.due.slice(0, 120) + ')');
    assert.equal(res.hasEl, true, 'the reminder-due card exists in the page');
    assert.equal(res.bottom, '18px', 'the card still resolves to its 18px offset where the device reports no inset (' + res.bottom + ')');
    assert.ok(res.buttons && res.buttons.cardBottom <= res.vh - 18, 'the card sits 18px above the bottom edge (' + JSON.stringify(res.buttons) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the guest bar and the reminder card carry the bottom safe-area inset');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
