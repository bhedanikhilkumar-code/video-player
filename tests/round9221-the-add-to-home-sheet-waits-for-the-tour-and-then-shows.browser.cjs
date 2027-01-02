// Run with: node tests/round9221-the-add-to-home-sheet-waits-for-the-tour-and-then-shows.browser.cjs
//
// A first visit on an iPhone puts two surfaces on the screen: the welcome tour (#tourOverlay, full screen, z-index 9999)
// and the add-to-home sheet (#a2hs, z-index 90, 8s after load). The tour is the introduction and the sheet is a
// suggestion, so the sheet must wait - measured at 390x780 before this round, "Got it" and "Not now" both hit-tested to
// #tourOverlay, a card behind a modal whose buttons could not be tapped at all.
//
// This test loads a real first visit (no tour key, language already chosen so the picker stays away), forces the sheet
// with ?a2hs=1, and requires the order the owner chose: while the tour is up the sheet is down, and once the tour closes
// the sheet comes up and its buttons are its own - deferred, not lost.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8587;
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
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
const READ = () => {
  const tour = document.getElementById('tourOverlay');
  const sheet = document.querySelector('#a2hs.show');
  // Round 17310 (w16): the overlay is a popover styled pointer-events:none with the card inside it taking the pointer,
  // so "takes the pointer" was never the question - whether it is visible is.
  const tst = tour ? getComputedStyle(tour) : null;
  const tourUp = !!tour && !!tour.getClientRects().length && !tour.classList.contains('tour-out') && !!tst && tst.display !== 'none' && tst.visibility !== 'hidden' && parseFloat(tst.opacity || '1') > 0.05;
  const buttons = sheet ? [...sheet.querySelectorAll('button')].map((b) => {
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { text: b.textContent.trim().slice(0, 20), hit: hit ? (hit.id || hit.tagName) : null,
      hitIsSelf: !!hit && (hit === b || b.contains(hit)) };
  }) : [];
  return { tourUp, sheetShown: !!sheet, buttons, mainOk: window.__vpMainOk325 === true };
};
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 }, userAgent: IOS_UA, isMobile: true, hasTouch: true });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      // A real first visit: the language is already chosen (so the picker stays away) and the tour has NOT been seen.
      // Round 17310 (w16): the picker stays away only when the profile says the language was picked - seeded as
      // {lang:'en'} alone the picker came up and the tour never rendered, so the premise this guard rests on was false.
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true }));
      try { localStorage.removeItem('vp-tour.v1'); } catch (e) {}
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 120)));
    await p.goto('http://localhost:' + PORT + '/?a2hs=1', { waitUntil: 'load' });

    // The premise: this really is a first visit with the tour up, and the sheet really was asked for.
    await p.waitForFunction(() => { const t = document.getElementById('tourOverlay'); return !!t && !!t.getClientRects().length && !t.classList.contains('tour-out'); }, null, { timeout: 20000 });
    await p.waitForTimeout(3000);
    const during = await p.evaluate(READ);
    assert.equal(during.tourUp, true, 'the premise holds: the welcome tour is up');
    assert.equal(during.sheetShown, false, 'the add-to-home sheet stays down while the tour is up (' + JSON.stringify({ sheet: during.sheetShown, buttons: during.buttons }) + ')');

    // The owner's order: the sheet is deferred, not lost - it comes up when the tour closes.
    const skipped = await p.evaluate(() => { const b = document.getElementById('tourSkip'); if (!b) return false; b.click(); return true; });
    assert.equal(skipped, true, 'the tour offers its skip control');
    await p.waitForFunction(() => !!document.querySelector('#a2hs.show'), null, { timeout: 25000 });
    await p.waitForTimeout(600);
    const after = await p.evaluate(READ);
    assert.equal(after.sheetShown, true, 'the sheet comes up once the tour is gone');
    assert.ok(after.buttons.length >= 2, 'the sheet offers its two buttons (' + JSON.stringify(after.buttons.map((b) => b.text)) + ')');
    const dead = after.buttons.filter((b) => !b.hitIsSelf);
    assert.deepEqual(dead.map((b) => b.text + '->' + b.hit), [], 'every add-to-home button is the thing at its own centre (' + JSON.stringify(after.buttons) + ')');

    console.log('ok: sheet held back under the tour, then ' + JSON.stringify(after.buttons.map((b) => b.text + '->' + b.hit)));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
