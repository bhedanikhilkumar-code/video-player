// Run with: node tests/round9860-the-update-check-does-not-claim-latest-without-a-worker.browser.cjs
//
// Round 9860 (worker 14): Settings > "Check for updates" answered "You have the latest version." when the page had
// no service-worker registration at all. Measured on the base 3278884 over a real https origin with /sw.js
// answering 500: the app's own registration rejects (its catch swallows the error), getRegistration() resolves
// null, and the chip took that as "nothing newer exists". Nothing was fetched, nothing was compared, and the same
// page was not even saved for offline - so the one sentence a person uses to decide whether their copy is current
// was false in the state where it matters most, a broken deploy.
//
// The honest answer is the sentence the app already uses when the check cannot run: "Could not check. Try again."
//
// The origin is a real TLS server with a throwaway certificate made here by openssl, because the chip's own guard
// is `location.protocol !== "https:"` and a route-fulfilled https URL registers no worker at all. Chrome is told to
// ignore that certificate for this run only; no key is committed.
//
// Mutation: put back `if (!reg) { uDone(T("You have the latest version.")); return; }` and this test fails naming
// that sentence, which is what it read before the fix.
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
const COULD_NOT = 'Could not check. Try again.';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  // A deploy that cannot hand out the worker: registration rejects and the page is left with none.
  if (url.pathname === '/sw.js') { res.statusCode = 500; res.end('no'); return; }
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9860-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway localhost certificate for the https origin the app checks for updates on: ' + String(e.message).split('\n')[0]);
  }
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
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
    // The state under test, proved rather than assumed: no registration, and the app is on https so the chip's
    // first guard does not answer for it.
    const state = await page.evaluate(async () => {
      await new Promise(r => setTimeout(r, 1500));
      const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
      return { registration: !!reg, secure: location.protocol, controller: !!navigator.serviceWorker.controller };
    });
    assert.equal(state.secure, 'https:', 'the page must be on https, or the chip answers "needs a secure page" instead of reaching the branch under test');
    assert.equal(state.registration, false, 'the page must have no service-worker registration for this reading to mean anything');
    await page.evaluate(() => {
      const el = document.getElementById('updateCheckBtn');
      const sec = el && el.closest('section');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection(sec.id);
    });
    await page.waitForTimeout(300);
    await page.click('#updateCheckBtn', { timeout: 20000 });
    const seen = [];
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(250);
      const text = await page.evaluate(() => document.getElementById('updateCheckMsg').textContent);
      if (text && text !== CHECKING) { seen.push(text); break; }
    }
    assert.equal(seen.length, 1, 'the chip must answer within ten seconds instead of leaving "Checking for an update..." on screen');
    const answer = seen[0];
    assert.notEqual(answer, LATEST, 'with no worker there was nothing to check, so the chip must not claim the latest version');
    assert.equal(answer, COULD_NOT, 'with no worker the chip must say the check could not run: ' + answer);
    assert.equal(await page.evaluate(() => document.getElementById('updateCheckBtn').disabled), false, 'the chip must be usable again after a check that could not run');
    assert.deepEqual(errors, []);
    console.log('PASS the update check: with no service-worker registration the chip answers "' + COULD_NOT + '" instead of claiming "' + LATEST + '".');
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
