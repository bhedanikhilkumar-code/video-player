// Round 8844 (w6): faq10 says "Once the offline app copy is ready, the app can open without internet." The standard harness
// GUARD-BUDGET: 45 s - measured 16.5 s alone on 2026-12-27 by scripts/guard-budget.py
// in this repo launches with serviceWorkers:'block', so no offline claim has ever been driven there - this file is its own
// harness: a real https origin with a real worker, the shell cached, then the server answering 503 and a cold reload.
//
// Measured on main: online boot 3.6 s, worker activated and controlling, its shell cache holding 11 entries; with the
// server refusing every request the page still boots in 2.8 s, 221 sections, title "HD Video Player".
//
// Round 14205 (w14): the shell cache's name is the worker's, not this guard's. The guard read `vp-shell-v16` while sw.js
// had moved to `vp-shell-v27`, so the lookup found nothing, `shell` was 0 and the assertion failed with the real contents
// printed beside it - a red that named the app and was the guard's copy of a name that had moved on. It now reads the
// name out of sw.js, which is the file it is testing.
//
// Note on the offline banner: it stays hidden here, and that is right - navigator.onLine is still true because only the
// server is down, and the banner answers the browser's offline event, not a failed request. Do not "fix" that from this test.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
let down = false;
function serve(req, res) {
  if (down) { res.statusCode = 503; return res.end('offline'); }
  const url = new URL(req.url, 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  let data;
  try { data = fs.readFileSync(path.join(root, p)); } catch (e) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
  res.setHeader('cache-control', 'no-cache');
  res.end(data);
}
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-off-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors'] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 }).catch((e) => { throw new Error('round8844-offline-copy-opens-without-internet: the service worker never took control of the page within its timeout - the offline copy this guard opens comes from that worker, so a timeout here is the finding, not a slow box: ' + e.message); });
  await page.waitForTimeout(4000);
  const state = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const names = await caches.keys();
    const counts = {};
    for (const n of names) { const c = await caches.open(n); counts[n] = (await c.keys()).length; }
    return { active: reg && reg.active ? reg.active.state : 'none', controlled: !!navigator.serviceWorker.controller, caches: counts };
  });
  assert.equal(state.active, 'activated', 'the worker is running on a real https origin: ' + JSON.stringify(state));
  assert.ok(state.controlled, 'and it controls the page: ' + JSON.stringify(state));
  const workerSrc = fs.readFileSync(require('node:path').join(__dirname, '..', 'sw.js'), 'utf8');
  const named = workerSrc.match(/var CACHE = "([^"]+)"/);
  assert.ok(named, 'the worker names its shell cache: ' + workerSrc.slice(0, 80));
  const shell = state.caches[named[1]] || 0;
  assert.ok(shell >= 8, 'the shell cache holds the app: ' + JSON.stringify(state.caches));

  down = true;
  const t1 = Date.now();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const ms = Date.now() - t1;
  assert.ok(ms < 30000, 'with the server refusing every request the app still boots, in ' + ms + 'ms');
  // Round 17555 (w14): the offline page builds its sections after __vpMainOk325, exactly as the online one does -
  // measured offline on 2027-01-02: 15 sections at ready, 18 a second later, 221 at two seconds. The count is waited for
  // instead of read once at ready, and the number it has to reach is unchanged at 221: a copy that really is trimmed
  // never gets there, so this waits for the page, it does not forgive a short one.
  await page.waitForFunction(() => document.querySelectorAll('section').length === 221, null, { timeout: 12000 }).catch(() => {});
  const after = await page.evaluate(() => ({ title: document.title, sections: document.querySelectorAll('section').length }));
  assert.equal(after.sections, 221, 'and the whole page is there offline: ' + JSON.stringify(after));
  console.log('Round 8844: the offline copy opens without internet - worker activated, ' + shell + ' shell files cached, cold offline boot in ' + ms + 'ms');
  await browser.close();
  server.close();
})();
