// Run with: node tests/round10105-the-update-chip-offline-says-the-check-needs-internet.browser.cjs
//
// Worker 14, round 10105. Round 9860 pinned the chip's answer when there is no service worker registration ("Could not
// check. Try again.") so that a check that never ran could not claim "You have the latest version." The offline case is
// the same question one branch over, and it had never been measured.
//
// Measured on a cold open with the network cut: pressing "Check for updates" answers, within a second and a half, "You
// are offline - the check needs internet."; the button stays enabled so the person can try again; and the chip never
// reaches the four-second "You have the latest version." fallback, which would be a claim about a comparison that never
// happened.
//
// The guard, shown able to fail: force the chip's offline branch off (if (navigator.onLine === false) -> if (false)) and
// the chip answers "Checking for an update..." and then settles on "You have the latest version." for a check it could
// not run - measured, both lines. The test stops earlier, on assertion 2, because the offline answer never appears.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const OFFLINE_CHECK = 'You are offline - the check needs internet.';
const LATEST = 'You have the latest version.';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10105-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await context.newPage();
  const chip = () => page.evaluate(() => ({
    msg: (document.getElementById('updateCheckMsg') || {}).textContent || '',
    disabled: (document.getElementById('updateCheckBtn') || {}).disabled,
  }));

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    const booted = await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 }).then(() => true).catch(() => false);
    assert.equal(booted, true, 'the app must open with the network cut');
    await page.waitForTimeout(500);

    const before = await chip();
    assert.equal(before.msg, '', 'the chip must claim nothing before it is asked: ' + JSON.stringify(before));
    assert.equal(before.disabled, false, 'the chip must be pressable: ' + JSON.stringify(before));

    await page.evaluate(() => document.getElementById('updateCheckBtn').click());
    await page.waitForTimeout(1500);
    const after = await chip();
    assert.equal(after.msg, OFFLINE_CHECK, 'the offline answer must name what is missing: ' + JSON.stringify(after));
    assert.equal(after.disabled, false, 'the chip must stay pressable after an offline answer: ' + JSON.stringify(after));

    await page.waitForTimeout(5000);
    const settled = await chip();
    assert.notEqual(settled.msg, LATEST, 'an offline check must never claim the app is up to date: ' + JSON.stringify(settled));
    assert.equal(settled.msg, OFFLINE_CHECK, 'the offline answer must stay put: ' + JSON.stringify(settled));

    console.log('the update chip offline answers honestly: ' + JSON.stringify({ before: before.msg, after: after.msg, settled: settled.msg }));
  } finally {
    await context.close(); await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
