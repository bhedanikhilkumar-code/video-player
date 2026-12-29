// Round 11289 (w6): with no service worker registration the update chip said "Could not check. Try again." - advice that
// cannot work, because there is nothing to check against until the page has a saved copy and trying again does not make
// one. The app registers /sw.js at boot, so this state means that registration has not happened or has failed; the honest
// next step is a reload, which re-runs it. Measured on main: the old sentence.
// The page is served over https because the chip's own guard refuses anything else, and getRegistration is stubbed to
// answer "nothing registered" - the state the branch exists for, which a test cannot arrange by timing.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const SAID = 'Could not check - this page has no saved copy to update yet. Reload it and try again.';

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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11289-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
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
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { navigator.serviceWorker.getRegistration = () => Promise.resolve(undefined); });
    await page.evaluate(() => document.getElementById('updateCheckBtn').click());
    await page.waitForTimeout(1500);
    const msg = (await page.evaluate(() => (document.getElementById('updateCheckMsg') || {}).textContent || '')).trim();
    assert.equal(msg, SAID, 'a page with no saved copy says so and says to reload: ' + msg);
    const disabled = await page.evaluate(() => (document.getElementById('updateCheckBtn') || {}).disabled);
    assert.equal(disabled, false, 'the chip stays pressable');
    console.log('Round 11289: the update chip says the page has no saved copy yet, and to reload');
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error(e); process.exit(1); });
