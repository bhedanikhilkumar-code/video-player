// Run with: node tests/round-11604-an-update-that-did-not-touch-the-worker-is-still-an-update.browser.cjs
//
// Worker 14, round 11604. The update chip's whole answer comes from reg.update() and its "updatefound" event, and the
// browser only reports an update when /sw.js itself changed. A build that replaces the app script and leaves sw.js byte
// for byte the same - which is every build in this repo, because the worker names no hashes - therefore finds no new
// worker, and after four seconds the chip tells the person "You have the latest version." while the site is already
// serving a newer build. That is the check lying about the one thing it exists to answer.
//
// Measured on a real https origin with a real worker: the app boots, a new build is deployed (new index.html naming a
// new app script, sw.js untouched), the person presses "Check for updates", and the chip must say the app's own
// ready sentence - because the reload that follows really does hand them the new build, which this run also checks.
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

const READY = 'A new version is ready - reload the page to use it.';
const LATEST = 'You have the latest version.';

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pend-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;

  // The build that is already live, and the one that arrives: a new app script, sw.js untouched.
  const oldHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const oldBundle = (oldHtml.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
  assert.ok(oldBundle, 'the live document must name an app script');
  const oldBundleText = fs.readFileSync(path.join(root, oldBundle), 'utf8');
  const newBundleText = oldBundleText + '\nwindow.__vpBuildMarker11604 = "B";\n';
  const newBundle = 'app-1.' + crypto.createHash('sha256').update(newBundleText).digest('hex').slice(0, 10) + '.js';
  const newHtml = oldHtml.split(oldBundle).join(newBundle);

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
    assert.equal(await page.evaluate(() => window.__vpBuildMarker11604 || null), null, 'the page must start on the old build');

    const readyText = await page.evaluate((t) => (typeof T === 'function' ? T(t) : t), READY);
    const latestText = await page.evaluate((t) => (typeof T === 'function' ? T(t) : t), LATEST);
    const checkingText = await page.evaluate(() => (typeof T === 'function' ? T('Checking for an update...') : 'Checking for an update...'));
    async function press() {
      await page.evaluate(() => { const m = document.getElementById('updateCheckMsg'); if (m) m.textContent = ''; document.getElementById('updateCheckBtn').click(); });
      await page.waitForFunction((checking) => {
        const m = document.getElementById('updateCheckMsg');
        return m && m.textContent && m.textContent !== checking;
      }, checkingText, { timeout: 40000, polling: 200 });
      return page.evaluate(() => document.getElementById('updateCheckMsg').textContent);
    }

    // With nothing deployed, the same press must still say the app is current - the fix must not turn the chip into a
    // permanent "new version ready".
    const same = await press();
    assert.equal(same, latestText, 'a check with nothing new must say the app is current; the chip said ' + JSON.stringify(same));

    // The deploy that does not touch the worker.
    over['/index.html'] = newHtml;
    over['/' + newBundle] = newBundleText;

    const said = await press();
    assert.equal(said, readyText,
      'a build that replaced the app script is an update the person can take; the chip said ' + JSON.stringify(said));

    // The promise the chip just made is real: the reload hands them the new build.
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    const afterReload = await page.evaluate(() => ({ marker: window.__vpBuildMarker11604 || null, running: (document.querySelector('script[src*="app-1."]') || {}).getAttribute ? document.querySelector('script[src*="app-1."]').getAttribute('src') : null }));
    assert.equal(afterReload.marker, 'B', 'the reload the chip promised must serve the new build: ' + JSON.stringify(afterReload));
    console.log('an update that did not touch the worker is still an update: ' + JSON.stringify({ said, afterReload }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
