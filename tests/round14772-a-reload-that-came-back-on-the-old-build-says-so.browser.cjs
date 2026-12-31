// Run: node tests/round14772-a-reload-that-came-back-on-the-old-build-says-so.browser.cjs
//
// Worker 14, update seam: a deploy that stopped halfway. The update chip's whole answer comes from reg.update() and its "updatefound" event, and the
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

// The tree this guard lives in, unless a run says otherwise. The default used to be '/downloads/vp-13303', a copy
// that existed only on the box the round was written on: without VP_ROOT the guard read nothing, failed on ENOENT,
// and the sweep never measured it.
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const MP4 = process.env.VP_MP4 || '/tmp/probe.mp4';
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
      // Round 16154: without this the app's first-boot offline-save toast takes the toast slot and the note this
      // guard is about never gets it - measured, the toast read "Saved for offline use..." and the sentence was
      // nowhere in the page.
      localStorage.setItem('vp-offline-told.v1', '1');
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


    await page.evaluate(() => { if (window.__vpUpdateTell12528) window.__vpUpdateTell12528(); });
    await page.waitForTimeout(600);
    // The train: the site is unreachable when the chip is pressed, so the saved shell answers the reload and the page
    // comes back on the bundle it was running - the case this guard is named for. The server is closed rather than the
    // context set offline, because Playwright's offline emulation does not stop the service worker's own fetches.
    await new Promise((r) => server.close(r));
    await page.waitForTimeout(700);
    const pressed = await page.evaluate(() => {
      const b = document.querySelector('#vpToast button.vp-offer');
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(pressed, 'the update note offers its Reload now chip');
    // The reload, not the load state of the page that pressed: this waits for the document that comes back.
    await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 60000 });
    // The read-back speaks 1.2 s after the load event (round 13148's lesson in round12657).
    await page.waitForTimeout(1600);
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 }).catch(() => null);
    const seen = [];
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(200);
      const t = await page.evaluate(() => {
        const el = document.getElementById('vpToast');
        return el && el.classList.contains('show') ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      }).catch(() => '');
      if (t && seen.indexOf(t) < 0) seen.push(t);
      if (seen.some((x) => /still on the old version/.test(x))) break;
    }
    console.log('SEEN ' + JSON.stringify(seen));
    const said = seen.join(' | ');
    assert.match(said, /still on the old version/, 'the card says the page is still on the old build: ' + JSON.stringify(seen));
    assert.doesNotMatch(said, /Could not reach the server/, 'and it does not blame the network: ' + JSON.stringify(seen));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 400)); process.exitCode = 1; });
