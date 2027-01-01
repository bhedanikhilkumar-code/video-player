// Run with: node tests/round9222-the-boot-check-watches-every-bundle.browser.cjs
//
// #boot-check-325 promises "Part of the app did not start" and watched exactly one flag, __vpMainOk325, set at the end
// of app-1. The page names five bundles. Blocking app-2 (a bundle that fails after app-1, which is what a phone on a
// bad network does) left the flag set and the page silent: measured at 390x780, no #vpBootWarn325 and no other sign,
// while a whole feature area was missing.
//
// Every bundle now sets a flag at its own end (window.__vpBundlesOk9022["app-N"] = true), and the check requires every
// app-*.js the page names to have one. This test blocks one bundle at a time and requires the banner, then boots
// normally and requires it to stay away.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8589;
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
async function boot(browser, blockName) {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
  await context.route('**/*', (r) => {
    const u = r.request().url();
    if (!u.startsWith('http://localhost:' + PORT)) return r.abort();
    if (blockName && new RegExp('/' + blockName + '\\.[0-9a-f]+\\.js$').test(u)) return r.abort();
    return r.continue();
  });
  await context.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    localStorage.setItem('vp-tour.v1', '1');           // no tour overlay over the banner
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 120)));
  await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
  // The banner waits for load and then its own timer; 4s covers it.
  await p.waitForTimeout(4000);
  const out = await p.evaluate(() => {
    const bar = document.getElementById('vpBootWarn325');
    const flags = window.__vpBundlesOk9022 || {};
    const named = [...document.querySelectorAll('script[src]')].map((s) => /(app-\d+)\.[0-9a-f]+\.js/.exec(s.getAttribute('src') || '')).filter(Boolean).map((m) => m[1]);
    return { bar: !!bar, barText: bar ? bar.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : null,
      mainOk: window.__vpMainOk325 === true, flags, named };
  });
  await context.close();
  return { ...out, errors: [...new Set(errors)].slice(0, 3) };
}
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    // The premise: the page names five bundles, so blocking one of them is a real partial start.
    const clean = await boot(browser, null);
    assert.equal(clean.named.length >= 5, true, 'the page names its bundles (' + JSON.stringify(clean.named) + ')');
    assert.equal(clean.mainOk, true, 'a normal boot sets the main flag');
    assert.equal(clean.bar, false, 'a normal boot shows no banner (' + JSON.stringify(clean) + ')');

    for (const bundle of ['app-2', 'app-3']) {
      const partial = await boot(browser, bundle);
      assert.equal(partial.mainOk, true, 'the premise holds for ' + bundle + ': app-1 still finishes, so the old check would have said fine');
      assert.equal(partial.bar, true, 'blocking ' + bundle + ' is reported by the boot check (' + JSON.stringify(partial) + ')');
    }

    console.log('ok: five bundles named, blocking app-2 and app-3 each raise the banner, a normal boot raises none');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
