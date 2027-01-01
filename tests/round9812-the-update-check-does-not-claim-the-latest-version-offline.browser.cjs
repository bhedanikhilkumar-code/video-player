// Run with: node tests/round9812-the-update-check-does-not-claim-the-latest-version-offline.browser.cjs
//
// Round 9812 (worker 14): with the network down, Settings > "Check for updates" answered "You have the latest
// version." Measured on 2026-12-16 at the base 309cd53, over https so the app's own registration runs: with
// navigator.onLine false the browser's update check resolves without fetching anything, so `found` stayed false,
// the four-second fallback fired, and the chip claimed a comparison that never happened. Nothing was checked, and
// the person was told they were up to date.
//
// This test drives the real page over a real https origin, because the chip's own guard is `location.protocol
// !== "https:"` - on plain http it answers "Update check needs a secure (https) page." and never reaches the
// branch under test. A route-fulfilled https URL does not register a worker at all, so the origin is a real TLS
// server with a throwaway self-signed certificate, generated here with openssl into a temp directory: no key is
// committed, and Chrome is told to ignore the certificate for this run only.
//
// The three readings are one sequence on one page: online answers "You have the latest version." (the positive
// control - the sentence is reachable), offline must NOT say it and must name the missing connection instead,
// and back online answers it again, so the difference is the network state and not the order of the clicks.
// Mutation: delete the offline guard in the chip's click handler and the offline reading goes back to "You have
// the latest version.", which is what this test read before the fix.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const CHECKING = 'Checking for an update...';
const LATEST = 'You have the latest version.';
const OFFLINE = 'You are offline - the check needs internet.';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9812-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway localhost certificate for the https origin the app registers its worker on: ' + String(e.message).split('\n')[0]);
  }
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    // --ignore-certificate-errors makes the throwaway certificate usable; --allow-insecure-localhost keeps the
    // origin a secure context, which is what lets the page register /sw.js the way it does in production.
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await context.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      } catch (e) {}
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    // The chip's offline branch needs a registration to be asked about, so wait for the app's own one rather
    // than for a controller: on a first visit the page is not controlled yet, and that is a normal load.
    const registered = await page.evaluate(async () => {
      for (let i = 0; i < 100; i++) {
        const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
        if (reg) return true;
        await new Promise(r => setTimeout(r, 200));
      }
      return false;
    });
    assert.equal(registered, true, 'the app must register its service worker on this origin before the update check can be asked anything');
    // The chips live in the Help section, which starts collapsed; open it the way the app does.
    await page.evaluate(() => {
      const el = document.getElementById('updateCheckBtn');
      const sec = el && el.closest('section');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection(sec.id);
    });
    await page.waitForTimeout(300);
    const visible = await page.evaluate(() => { const r = document.getElementById('updateCheckBtn').getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    assert.equal(visible, true, 'the update chip must be on screen after its section is opened');

    const answer = async () => {
      await page.click('#updateCheckBtn', { timeout: 20000 });
      const seen = [];
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(250);
        const text = await page.evaluate(() => document.getElementById('updateCheckMsg').textContent);
        if (text && text !== CHECKING) { seen.push(text); break; }
      }
      assert.equal(seen.length, 1, 'the check must answer within ten seconds instead of leaving "Checking for an update..." on screen');
      return seen[0];
    };

    const online = await answer();
    assert.equal(online, LATEST, 'with the network up and no new worker, the chip must say so: ' + online);

    await context.setOffline(true);
    assert.equal(await page.evaluate(() => navigator.onLine), false, 'the browser must report itself offline before this reading means anything');
    const offline = await answer();
    assert.notEqual(offline, LATEST, 'with the network down nothing was compared, so the chip must not claim the latest version');
    assert.equal(offline, OFFLINE, 'with the network down the chip must name the missing connection: ' + offline);
    assert.equal(await page.evaluate(() => document.getElementById('updateCheckBtn').disabled), false, 'the chip must be usable again after the offline answer');

    await context.setOffline(false);
    const back = await answer();
    assert.equal(back, LATEST, 'back online, with no new worker, the chip says the same thing it said before the network dropped: ' + back);

    assert.deepEqual(errors, []);
    console.log('PASS the update check: online it answers "' + LATEST + '", offline it answers "' + OFFLINE + '" instead of claiming the latest version, and back online it answers the first again.');
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
