// Run with: node tests/round9861-the-readiness-card-names-the-real-cause.browser.cjs
//
// Round 9861 (worker 14): with /sw.js answering 500 - a deploy that cannot hand out the worker - Settings >
// "Check offline readiness" answered "Offline saving is not available here (private window or a page that is not
// secure)." Measured on the base 4aa42aa: the page was https, isSecureContext was true, window.caches existed and
// the Cache API answered, and the only thing wrong was that no worker had ever installed. The card blamed the
// person's browser for a state their browser was not in, and that is the sentence that stops them looking further.
//
// The failure's own name is "unsupported", which is what offlineRequest342 rejects with when there is no active
// worker - a state a private window and a non-secure page share with a broken deploy. So the cause is now read
// from the page (serviceWorker present, isSecureContext) rather than from the failure's name, and each side keeps
// the sentence the app already had for it.
//
// Both halves are driven, because a sentence moved out of a state has to be shown still present in the state it
// was written for: the second context removes navigator.serviceWorker before the page boots, which is the one case
// where the private-window sentence is true.
//
// Mutation: put back `err.message === "unsupported" ? <private-window sentence>` and the first half fails naming it.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const CHECKING = 'Checking...';
const NOT_HERE = 'Offline saving is not available here (private window or a page that is not secure).';
const NOT_SAVED = 'Not saved for offline yet. Open the app once with internet and check again.';

let workerBroken = true;
function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (workerBroken && url.pathname === '/sw.js') { res.statusCode = 500; res.end('no'); return; }
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(); }
}

async function boot(browser, origin, { hideWorker }) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await context.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  await context.addInitScript((hide) => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    } catch (e) {}
    if (hide) { try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {} }
  }, !!hideWorker);
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await page.evaluate(() => {
    const el = document.getElementById('offlineCheckBtn');
    const sec = el && el.closest('section');
    if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection(sec.id);
  });
  await page.waitForTimeout(300);
  return { context, page, errors };
}

async function readiness(page) {
  await page.click('#offlineCheckBtn', { timeout: 20000 });
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(250);
    const text = await page.evaluate(() => document.getElementById('offlineCheckMsg').textContent);
    if (text && text !== CHECKING) return text;
  }
  return null;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9861-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway localhost certificate for the https origin the app saves itself on: ' + String(e.message).split('\n')[0]);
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
    // 1. A secure page the browser can save, with a worker that never installed.
    const a = await boot(browser, origin, { hideWorker: false });
    const state = await a.page.evaluate(async () => ({
      registration: !!(await navigator.serviceWorker.getRegistration().catch(() => null)),
      secure: window.isSecureContext, protocol: location.protocol, cachesApi: !!(window.caches && caches.keys),
    }));
    assert.equal(state.secure, true, 'the page must be a secure context, or the private-window sentence would be true');
    assert.equal(state.protocol, 'https:', 'the page must be on https for the same reason');
    assert.equal(state.cachesApi, true, 'the Cache API must be there, or the card would answer from its first guard');
    assert.equal(state.registration, false, 'the page must have no worker for this reading to mean anything');
    const first = await readiness(a.page);
    assert.notEqual(first, NOT_HERE, 'the page is secure and the Cache API is there, so the card must not blame the browser: ' + first);
    assert.equal(first, NOT_SAVED, 'a secure page with no worker is a copy that is not saved yet: ' + first);
    assert.deepEqual(a.errors, []);
    await a.context.close();

    // 2. The state the private-window sentence was written for: no service worker API at all.
    workerBroken = false;
    const b2 = await boot(browser, origin, { hideWorker: true });
    const second = await readiness(b2.page);
    assert.equal(second, NOT_HERE, 'with no service worker API the card still says offline saving is not available here: ' + second);
    await b2.context.close();

    console.log('PASS the readiness card: on a secure page with a broken worker it says "' + NOT_SAVED + '", and with no service worker API at all it still says "' + NOT_HERE + '".');
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
