// Run with: node tests/round9231-every-visible-workspace-chip-answers.browser.cjs
//
// The lane's trigger list ends with "a disabled control looks enabled". This is the widest net in the lane: with an
// empty library and nothing playing - the state a first visit is in - every visible chip in the workspace and the
// player is clicked once, and each one must answer. An answer is one of: storage changed, the toast changed (a sentence
// for the person), a dialog opened, or the click threw. A chip that only repaints itself and says nothing is a control
// that presents as usable and does nothing.
//
// Measured on 110 visible chips on 2026-12-16: none was dead. That is the reading this test keeps true.
//
// What the instrument cannot see, and says so: a control that repaints the page without telling the person anything
// would pass as long as it also changed the toast from a *previous* message - so the toast is compared per click, not
// once. And a control whose whole effect is a visual state (a look, a theme) legitimately answers through storage, which
// is why storage is one of the accepted answers rather than a stronger signal.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8675;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], queue: [], hist: [], later: [] }));
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 140)));
    await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2000);

    const sweep = await p.evaluate(async () => {
      const snap = () => { try { return localStorage.getItem('vp-library.v1') + '|' + localStorage.getItem('vp-prefs.v1'); } catch (e) { return ''; } };
      const list = [];
      for (const el of document.querySelectorAll('button, .chip, [role="button"]')) {
        if (!el.id) continue;
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
        if (el.hidden || el.disabled || !el.getClientRects().length || r.width < 8 || r.height < 8) continue;
        if (el.closest('dialog,[role="dialog"],.vp-ask-card,#help,#lib')) continue;   // workspace and player chips
        list.push(el);
      }
      const out = [];
      for (const el of list.slice(0, 110)) {
        const before = snap(), toastBefore = (document.getElementById('vpToast') || {}).textContent || '';
        let thrown = null;
        try { el.click(); } catch (e) { thrown = String(e).slice(0, 80); }
        await new Promise((r) => setTimeout(r, 160));
        const after = snap(), toastAfter = (document.getElementById('vpToast') || {}).textContent || '';
        out.push({ id: el.id, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 34),
          answered: before !== after || toastAfter !== toastBefore || !!document.querySelector('dialog[open]') || !!thrown });
      }
      return out;
    });

    // The premise: the sweep really did click a useful number of chips, so "none dead" is not "none looked at".
    assert.ok(sweep.length >= 40, 'the premise holds: the sweep found the workspace chips (' + sweep.length + ')');
    const dead = sweep.filter((c) => !c.answered).map((c) => c.id + ' "' + c.text + '"');
    assert.deepEqual(dead, [], 'every visible workspace chip answered: storage, a sentence, a dialog, or an error (' + dead.length + ' of ' + sweep.length + ' did not: ' + JSON.stringify(dead.slice(0, 8)) + ')');
    assert.deepEqual(errors, [], 'no page error during the sweep (' + JSON.stringify(errors.slice(0, 3)) + ')');

    console.log('ok: ' + sweep.length + ' visible workspace chips clicked, every one answered');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
