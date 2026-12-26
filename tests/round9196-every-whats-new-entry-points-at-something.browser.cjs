// Run with: node tests/round9196-every-whats-new-entry-points-at-something.browser.cjs
//
// What's new is the app's other promise surface: each entry names a feature and a selector it says is that feature. A
// row that points at an element the app never builds is a promise with nothing behind it, and the app's own jump path
// says "This one shows up only when it can be used." - which is honest only if the element really does show up in some
// state. This sweeps every entry the app registers on a cold boot, resolves each selector, and allows exactly the four
// ids that are built only in a condition the boot does not reach, each named with its condition.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8540;
// Built only when their condition holds - verified in the source, and named here so a NEW unresolved id fails the test.
const CONDITIONAL = {
  '#vpBootWarn325': 'built by index.html only when the boot self-check fails',
  '#laterFoldBtn324': 'built when Watch later holds more than 30 videos',
  '#vpSubWhy9416': 'not an element: the jump path calls __vpSubWhy9416() to toast the reason instead',
  '#vpSizeWhy9424': 'not an element: the jump path calls __vpSizeWhy9424() to toast the reason instead'
};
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
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      // Record every registration without changing what the app does with it.
      window.__wnewLog = [];
      let real = null;
      Object.defineProperty(window, '__vpWnew283', {
        configurable: true,
        get() { return real || function () {}; },
        set(fn) {
          real = function (title, target) {
            window.__wnewLog.push({ title: String(title), target: String(target) });
            return fn.apply(this, arguments);
          };
        }
      });
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    // Entries register from load handlers with timers up to about 13 s; give the last of them room.
    await p.waitForTimeout(16000);

    const entries = await p.evaluate(() => {
      const seen = window.__wnewLog || [];
      return seen.map((e) => {
        let exists = false;
        try { exists = !!document.querySelector(e.target); } catch (err) { exists = false; }
        return { title: e.title, target: e.target, exists };
      });
    });
    assert.ok(entries.length > 400, 'the app registers its What\'s new entries (' + entries.length + ' seen)');
    const unresolved = entries.filter((e) => !e.exists);
    const unexplained = unresolved.filter((e) => !CONDITIONAL[e.target]);
    assert.equal(unexplained.length, 0, 'every entry resolves or is one of the four conditional ids - unresolved and unexplained: ' +
      unexplained.slice(0, 6).map((e) => e.target + ' (' + e.title + ')').join(', '));
    assert.equal(errors.length, 0, 'nothing threw while registering (saw: ' + errors.slice(0, 2).join(' | ') + ')');

    // The two that are not elements must at least be callable: their What's new row calls the function, so a missing
    // function would be a dead row. (The toast the function shows is not asserted here: the app's toast element is
    // styled out of the flow and reading its text is its own measurement, so this round claims only that the jump runs.)
    for (const sel of ['#vpSubWhy9416', '#vpSizeWhy9424']) {
      const r = await p.evaluate((s) => {
        const fn = s === '#vpSubWhy9416' ? window.__vpSubWhy9416 : window.__vpSizeWhy9424;
        if (typeof fn !== 'function') return 'not a function';
        try { fn(); return null; } catch (e) { return String(e); }
      }, sel);
      assert.equal(r, null, 'the jump for ' + sel + ' is a function that runs without throwing' + (r ? ' (saw ' + r + ')' : ''));
    }

    await context.close();
    console.log('PASS every What\'s new entry points at something: ' + entries.length + ' entries registered, ' +
      (entries.length - unresolved.length) + ' resolve on a cold boot, and the ' + unresolved.length +
      ' that do not are the four conditional ids, each named with its condition (' + unresolved.map((e) => e.target).join(', ') + '); ' +
      'and the two non-element jumps are callable functions that run without throwing.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
