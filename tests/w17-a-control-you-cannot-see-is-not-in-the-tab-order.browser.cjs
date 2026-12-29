// GUARD-BUDGET: 45 s - one page load and a scroll; measured 18 s on this box 2026-12-25
// Round w17 tooling: a control you cannot see is not in the tab order.
//
// Measured today and pinned here: #toTop is aria-hidden="true" with tabindex="-1" and opacity 0 at the top of the page,
// and becomes aria-hidden="false" with tabindex="0", opacity 1 and the name "Back to top" once the page is scrolled -
// a focusable control that a screen reader cannot see is the bug this pins against. The sleep pill's three buttons are
// the same shape: not tabbable while their group is aria-hidden and transparent. Tooling round: nothing in the page
// changes, this only stops the good behaviour from regressing.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { if (location.hostname === '127.0.0.1') { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); } });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 80)));
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);

    const top = () => p.evaluate(() => {
      const el = document.getElementById('toTop');
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { ah: el.getAttribute('aria-hidden'), ti: el.getAttribute('tabindex'), op: cs.opacity, label: el.getAttribute('aria-label') || '', tabbable: el.tabIndex >= 0 };
    });
    const rest = await top();
    console.log('  at the top: ' + JSON.stringify(rest));
    assert.ok(rest, 'the back-to-top button is on the page');
    assert.equal(rest.ah, 'true', 'a control nobody can see is hidden from assistive tech');
    assert.equal(rest.tabbable, false, 'and it is not in the tab order');
    assert.equal(Number(rest.op), 0, 'and it is transparent');

    await p.evaluate(() => window.scrollTo(0, 3000));
    await p.waitForTimeout(1200);
    const shown = await top();
    console.log('  scrolled: ' + JSON.stringify(shown));
    assert.equal(shown.ah, 'false', 'once it is on screen it is no longer hidden from assistive tech');
    assert.equal(shown.tabbable, true, 'and it can be reached');
    assert.equal(Number(shown.op), 1, 'and it is visible');
    assert.equal(shown.label, 'Back to top', 'and it says what it does');

    const pill = await p.evaluate(() => {
      const group = document.getElementById('sleepPill');
      if (!group) return { missing: true };
      const ids = ['sleepPillGo', 'sleepPillPlus', 'sleepPillOff'];
      const cs = getComputedStyle(group);
      return { ah: group.getAttribute('aria-hidden'), op: cs.opacity, buttons: ids.map((id) => { const b = document.getElementById(id); return b ? b.tabIndex : null; }) };
    });
    console.log('  sleep pill: ' + JSON.stringify(pill));
    if (!pill.missing && pill.ah === 'true' && Number(pill.op) === 0) {
      assert.ok(pill.buttons.every((t) => t === null || t < 0), 'a transparent, aria-hidden group holds no tabbable button: ' + JSON.stringify(pill.buttons));
    }

    assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
    console.log('PASS a control you cannot see is not in the tab order - back-to-top and the sleep pill both hand their place back');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
