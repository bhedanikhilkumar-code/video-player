// Run with: node tests/round-pending-three-updates-leave-one-bundle-in-the-shell.browser.cjs
//
// Worker 14, round 12445. Every build ships a new app-1.*.js under the same shell cache name, and the worker prunes the
// bundles the current document does not name (11304). That was measured once, for a single deploy. The promise the person
// actually lives with is the repeated one: after several updates in a row the device holds one bundle, not one per update,
// and the copy that opens with the network down is the newest build. A prune that only fires on the first update creeps.
//
// Measured on a real https origin with a real worker: three builds are deployed one after another, each landing on its own
// marker, and then the shell cache and the offline document are read.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const over = {};

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = over[name] !== undefined ? Buffer.from(over[name]) : fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pend-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;

  const baseHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const baseBundle = (baseHtml.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
  assert.ok(baseBundle, 'the live document must name an app script');
  const baseBundleText = fs.readFileSync(path.join(root, baseBundle), 'utf8');
  const baseSw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });

    // Three builds, one after another, each a new app script and new worker bytes.
    let lastBundle = baseBundle;
    for (const mark of ['B', 'C', 'D']) {
      const text = baseBundleText + '\nwindow.__vpBuildMarker12445 = "' + mark + '";\n';
      const bundle = 'app-1.' + crypto.createHash('sha256').update(text + mark).digest('hex').slice(0, 10) + '.js';
      over['/index.html'] = baseHtml.split(baseBundle).join(bundle);
      over['/' + bundle] = text;
      over['/sw.js'] = baseSw + '\n// round 12445: build ' + mark + '\n';
      lastBundle = bundle;
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      const built = await page.evaluate(() => window.__vpBuildMarker12445 || null);
      assert.equal(built, mark, 'the reload must land on build ' + mark + ': ' + JSON.stringify({ built }));
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30000 });
      await page.waitForTimeout(1500);
    }

    // The shell cache, as the device holds it.
    const shell = await page.evaluate(async () => {
      const keys = await caches.keys();
      const shellName = keys.filter((k) => k.indexOf('vp-shell-') === 0)[0];
      const c = shellName ? await caches.open(shellName) : null;
      const entries = c ? (await c.keys()).map((r) => new URL(r.url).pathname) : [];
      return { keys, shellName, bundles: entries.filter((p) => /^\/app-1\.[0-9a-f]+\.js$/.test(p)), doc: entries.indexOf('/') >= 0 };
    });
    assert.deepEqual(shell.bundles, ['/' + lastBundle],
      'three updates must leave one bundle in the shell, the newest: ' + JSON.stringify(shell));
    assert.ok(shell.doc, 'the shell must still hold the document: ' + JSON.stringify(shell));

    // And the copy that opens with the network down is the newest build.
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    const offlineBuild = await page.evaluate(() => ({ marker: window.__vpBuildMarker12445 || null, online: navigator.onLine }));
    assert.equal(offlineBuild.marker, 'D', 'the saved app must open the newest build with the network down: ' + JSON.stringify(offlineBuild));
    console.log('three updates leave one bundle in the shell: ' + JSON.stringify({ shell, offlineBuild }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
