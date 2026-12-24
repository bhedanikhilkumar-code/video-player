// Run with: node tests/round9187-fixed-overlays-are-visible-to-the-right-check.browser.cjs
//
// `offsetParent === null` means "no positioned ancestor", NOT "not on screen": a position:fixed element always reports
// null. Two lanes hit this on the same night - the shortcut sheet read as closed while it was open, and worker 4's
// contrast probe skipped fixed controls - and tests/ uses the filter in 91 places, so the next guard written with it
// will silently see nothing.
//
// This test is the definition, next to the trap: the app's two fixed overlays are visible by box and by
// checkVisibility() while `offsetParent` says null, and the same reading says they are gone once they are closed. A
// guard written with offsetParent cannot pass it.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8528;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
// The reading this repo should use for "is it on screen": a real box plus checkVisibility, never offsetParent.
const ON_SCREEN = `(el) => { if (!el) return false; const r = el.getBoundingClientRect();
  const shown = (r.width > 0 && r.height > 0) && (el.checkVisibility ? el.checkVisibility() : true);
  return shown; }`;
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });

    const read = (selector) => p.evaluate(([sel, onScreen]) => {
      const el = [...document.querySelectorAll(sel)].pop();
      if (!el) return { found: false };
      const r = el.getBoundingClientRect();
      return {
        found: true,
        position: getComputedStyle(el).position,
        offsetParentNull: el.offsetParent === null,
        width: Math.round(r.width),
        height: Math.round(r.height),
        onScreen: (0, eval)('(' + onScreen + ')')(el)
      };
    }, [selector, ON_SCREEN]);

    // The note (a fixed toast).
    await p.evaluate(() => window.toast('visibility probe'));
    await p.waitForTimeout(400);
    const toast = await read('#vpToast');
    assert.equal(toast.found, true, 'the note exists');
    assert.equal(toast.position, 'fixed', 'the note is position:fixed');
    assert.equal(toast.offsetParentNull, true, 'and offsetParent says null while it is plainly on screen');
    assert.ok(toast.width > 0 && toast.height > 0, 'it has a real box: ' + toast.width + 'x' + toast.height);
    assert.equal(toast.onScreen, true, 'the reading this repo should use says on screen');

    // The shortcut sheet (also fixed).
    await p.keyboard.press('?');
    await p.waitForTimeout(500);
    const sheet = await read('#scHelpOverlay');
    assert.equal(sheet.found, true, 'the shortcut sheet exists');
    assert.equal(sheet.position, 'fixed', 'the sheet is position:fixed');
    assert.equal(sheet.offsetParentNull, true, 'and offsetParent says null while it covers the screen');
    assert.equal(sheet.onScreen, true, 'the reading this repo should use says on screen: ' + sheet.width + 'x' + sheet.height);

    // Closed, both readings agree it is gone.
    await p.keyboard.press('Escape');
    await p.waitForTimeout(500);
    const closed = await read('#scHelpOverlay');
    // Closed may mean hidden or removed from the document, and both are off screen.
    assert.equal(closed.found === false || closed.onScreen === false, true, 'once closed the sheet is off screen by the same reading: ' + JSON.stringify(closed));

    await context.close();
    console.log('PASS fixed overlays: the note ' + toast.width + 'x' + toast.height + ' and the sheet ' + sheet.width + 'x' + sheet.height +
      ' are on screen while offsetParent is null for both, and the same reading says the sheet is gone once it closes.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
