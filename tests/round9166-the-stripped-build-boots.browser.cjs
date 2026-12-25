// Run with: node tests/round9166-the-stripped-build-boots.browser.cjs
//
// The build now ships index.html and the app files with their comments and indentation stripped (scripts/strip-script.mjs,
// wired into scripts/package-static.mjs). This test builds that artifact, serves it the way a static host serves it, and
// drives the things a person would notice: the page boots, a local file plays, the library and the frame-stats panel
// open, a language switch works, and the share card renders.
//
// It builds the strip itself rather than trusting a checked-in artifact, so a change that breaks the strip fails here.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), assert = require('node:assert/strict');
const languageTap = require('./language-tap.cjs');
const root = path.resolve(__dirname, '..');
const MODULE = path.join(root, 'scripts', 'strip-script.mjs');

(async () => {
  const strip = await import(MODULE);
  // 1. Build the artifact: the page and the app files stripped, everything else copied as it ships.
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-build-'));
  const appFiles = fs.readdirSync(root).filter(f => /^app-.*\.js$/.test(f));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const strippedHtml = strip.stripHtml(html, 'index.html').code;
  fs.writeFileSync(path.join(out, 'index.html'), strippedHtml);
  const sizes = { index: [Buffer.byteLength(html), Buffer.byteLength(strippedHtml)], apps: [] };
  for (const file of appFiles) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    const result = strip.stripJs(src, file);
    const code = result.code + '//# sourceMappingURL=' + file + '.map\n';
    fs.writeFileSync(path.join(out, file), code);
    fs.writeFileSync(path.join(out, file + '.map'), strip.sourceMap(file, file, result.lineMap));
    sizes.apps.push([file, Buffer.byteLength(src), Buffer.byteLength(code)]);
  }
  for (const asset of ['manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable-512.png', 'sw.js']) {
    const from = path.join(root, asset);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(out, asset));
  }
  const before = sizes.index[0] + sizes.apps.reduce((a, x) => a + x[1], 0);
  const after = sizes.index[1] + sizes.apps.reduce((a, x) => a + x[2], 0);
  assert.ok(after < before, 'the artifact must be smaller than the sources');

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const file = path.join(out, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
    try {
      const body = fs.readFileSync(file);
      const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
      res.writeHead(200, { 'content-type': type, 'content-length': String(body.length), 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const seen = [];
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    await context.route('**/*', r => r.request().url().startsWith('http://127.0.0.1:' + port) ? r.continue() : r.abort());
    await context.addInitScript(() => { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 140)));

    // 2. It boots: the app's own ready flag, set by the last of the stripped files.
    await page.goto('http://127.0.0.1:' + port + '/');
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    assert.deepEqual(errors, [], 'no page errors on the stripped build');
    seen.push('boots: __vpMainOk325 on the stripped bytes');

    // 3. A local file plays.
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 30000 });
    seen.push('a local file plays: readyState >= 2');

    // 4. The library and the frame-stats panel open.
    assert.ok(await page.locator('#libScope').isVisible(), 'the library scope is visible');
    // #statsBtn belongs to the link player's controls, which stay off-screen while a local file is open, so it is
    // pressed the way the app's own code presses it: the handler still has to build the panel from stripped source.
    await page.evaluate(() => document.getElementById('statsBtn').click());
    await page.waitForFunction(() => { const b = document.getElementById('frameBox'); return b && b.getClientRects().length > 0; }, null, { timeout: 15000 });
    seen.push('the library and the frame-stats panel open');

    // 5. A language switch works and repaints a visible label.
    const labelBefore = await page.evaluate(() => document.getElementById('statsBtn').textContent.trim());
    await languageTap(page);
    await page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1')).lang !== 'en'; } catch (e) { return false; } }, null, { timeout: 30000 });
    const labelAfter = await page.evaluate(() => document.getElementById('statsBtn').textContent.trim());
    assert.notEqual(labelAfter, labelBefore, 'a label changes with the language');
    seen.push('the language switch changes the preference and a visible label: "' + labelBefore + '" -> "' + labelAfter + '"');

    // 6. The share card renders with its controls. It lives in the link player's controls, so a link is loaded the
    //    way the app's own tests load one: the network is blocked, the controls still have to appear.
    await page.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.locator('#loadBtn').click();
    await page.locator('#controls').waitFor({ state: 'visible', timeout: 30000 });
    const card = page.locator('#ctl-share');
    assert.ok(await card.isVisible(), 'the share card is visible');
    const controls = await card.locator('button, a, input').count();
    assert.ok(controls > 0, 'the share card carries controls');
    seen.push('the share card renders with ' + controls + ' controls');

    console.log('PASS the stripped build boots and works: ' + seen.length + ' steps, artifact ' + before + ' -> ' + after + ' bytes of source (index.html ' + sizes.index[0] + ' -> ' + sizes.index[1] + ', app files ' + sizes.apps.map(a => a[0].slice(0, 5) + ' ' + a[1] + '->' + a[2]).join(', ') + ')\n  ' + seen.join('\n  '));
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(out, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
