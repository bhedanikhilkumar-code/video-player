// Run with: node tests/round9220-the-crash-banner-does-not-cover-the-add-to-home-buttons.browser.cjs
//
// When part of the app does not start, #boot-check-325 appends #vpBootWarn325: a fixed bar at bottom:18px, z-index
// 99999, carrying the one Reload it allows. The add-to-home sheet (#a2hs, z-index 90) appears on iPhone 8 seconds after
// load and owns the bottom of the screen. index.html already lifts every other bottom card above it by the sheet's
// measured height (body:has(#a2hs.show) #vpToast / #remDue517 / .guestbar339 all use var(--vp-a2hs-h,240px)). The crash
// bar was the one that did not, so on a partial start it landed on the sheet's own buttons.
//
// Measured at 390x780 with app-1 blocked, in WebKit and in Chromium: bar [98,635,195,127] against sheet
// [12,557,366,211], overlap 24765px^2, and elementFromPoint at the centre of "Not now" returned #vpBootWarn325.
//
// This test forces both surfaces (app-1 blocked for the bar, ?a2hs=1 for the sheet at 800ms) and requires the bar to
// keep clear of the sheet: no overlap, and no sheet button hit-tested to the bar. The welcome tour is a second layer
// above the sheet (z-index 9999, full screen); this round does not change that, so the test records which element each
// button actually hits rather than pinning it - see the lane note for the reading.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8585;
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
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 }, userAgent: IOS_UA, isMobile: true, hasTouch: true });
    await context.route('**/*', (r) => {
      const u = r.request().url();
      if (!u.startsWith('http://localhost:' + PORT)) return r.abort();
      // Blocking the bundle is how a phone on a bad network sees this: the page runs, app-1 never arrives, so
      // __vpMainOk325 stays unset and the boot check shows its bar.
      if (/\/app-1\.[0-9a-f]+\.js$/.test(u)) return r.abort();
      return r.continue();
    });
    // Round 9802 (worker 5): the add-to-home sheet waits for the welcome tour, and a fresh profile has the tour up,
    // so the sheet never appeared and this guard's second premise failed on the current tip. The tour is a layer
    // above the sheet, which this round never changed, so it is marked seen here and the guard keeps asking its own
    // question: with a chunk missing, does the crash bar stay clear of the sheet?
    await context.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/?a2hs=1', { waitUntil: 'load' });
    await p.waitForFunction(() => !!document.getElementById('vpBootWarn325'), null, { timeout: 20000 });
    await p.waitForFunction(() => !!document.querySelector('#a2hs.show'), null, { timeout: 20000 });
    await p.waitForTimeout(600);

    const state = await p.evaluate(() => {
      const bar = document.getElementById('vpBootWarn325');
      const sheet = document.querySelector('#a2hs.show');
      const rect = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
      const inside = (el, root) => !!el && !!root && (el === root || root.contains(el));
      const buttons = [...sheet.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { text: b.textContent.trim().slice(0, 20), rect: rect(b), hit: hit ? (hit.id || hit.tagName) : null,
          hitIsSelf: inside(hit, b), hitIsBar: inside(hit, bar) };
      });
      const reload = [...bar.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect();
        return { text: b.textContent.trim().slice(0, 20), hitIsBar: inside(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), bar) };
      });
      return { mainOk: window.__vpMainOk325 === true, bar: rect(bar), sheet: rect(sheet), buttons, reload };
    });

    // The premise: the page really reports a partial start, and the sheet is really up.
    assert.equal(state.mainOk, false, 'the premise holds: the page reports a partial start');
    assert.ok(state.buttons.length >= 2, 'the sheet offers its two buttons (' + JSON.stringify(state.buttons.map((b) => b.text)) + ')');

    const [bx, by, bw, bh] = state.bar, [sx, sy, sw, sh] = state.sheet;
    const ox = Math.max(0, Math.min(bx + bw, sx + sw) - Math.max(bx, sx));
    const oy = Math.max(0, Math.min(by + bh, sy + sh) - Math.max(by, sy));
    assert.equal(ox * oy, 0, 'the crash bar does not overlap the add-to-home sheet (bar ' + JSON.stringify(state.bar) + ' vs sheet ' + JSON.stringify(state.sheet) + ', overlap ' + (ox * oy) + 'px^2)');

    const coveredByBar = state.buttons.filter((b) => b.hitIsBar);
    assert.deepEqual(coveredByBar.map((b) => b.text), [], 'no add-to-home button is covered by the crash bar (' + JSON.stringify(state.buttons) + ')');

    assert.ok(state.reload.length === 1 && state.reload[0].hitIsBar, 'the bar\'s Reload is still tappable (' + JSON.stringify(state.reload) + ')');

    console.log('ok: bar ' + JSON.stringify(state.bar) + ' clear of sheet ' + JSON.stringify(state.sheet) + '; buttons ' + JSON.stringify(state.buttons.map((b) => b.text + '->' + b.hit)));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
