// GUARD-BUDGET: 180 s - five cases, each its own browser and its own https origin, and each press waits for the answer.
// Round 13358 (worker 14): the readiness check asks whether a newer build is deployed instead of waiting seven days.
//
// Round 13266 gave the readiness check a sentence for an old copy - "This copy is old. Check for updates." - decided from
// age alone, seven days. The Check for updates chip one line below in the same Help row asks the real question and knows.
// Measured before this round: with the copy whole and young and a newer build deployed behind it, the readiness line was
// empty while that chip answered "A new version is ready - reload the page to use it." The app knew and did not say.
//
// The copy here is real: the page saves itself through its own worker, then the origin starts serving a document that
// names a different bundle set. Nothing is faked in the page and nothing is stubbed - the comparison really fetches.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundle = (indexHtml.match(/app-\d+\.[0-9a-f]{6,}\.js/) || [])[0];
if (!bundle) throw new Error('the page names no app-*.js bundle, so this guard cannot deploy a newer build');
const NEW = bundle.replace(/([0-9a-f])\.js$/, (m, c) => (c === 'a' ? 'b' : 'a') + '.js');
const htmlB = indexHtml.split(bundle).join(NEW);
const OLD_SENTENCE = 'This copy is old. Check for updates.';
// The cache name and the record path belong to the worker: read them from sw.js rather than typing them here, so a cache
// bump in another round cannot leave this guard writing into a cache nothing reads.
const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const CACHE_NAME = (swText.match(/var CACHE = "([^"]+)"/) || [])[1];
const TOOK_PATH = (swText.match(/var TOOK_PATH = "([^"]+)"/) || [])[1];
if (!CACHE_NAME || !TOOK_PATH) throw new Error('sw.js no longer names CACHE and TOOK_PATH in the shape this guard reads');

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13358-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const state = { newer: false, docFetches: 0, refuseDoc: false };
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (p === '/index.html') {
      if (state.refuseDoc) { res.statusCode = 500; res.end(); return; }
      state.docFetches++;
      res.setHeader('content-type', 'text/html');
      res.setHeader('cache-control', 'no-cache');
      res.end(state.newer ? htmlB : indexHtml);
      return;
    }
    const real = p === '/' + NEW ? path.join(root, bundle) : path.join(root, p);
    try {
      const b = fs.readFileSync(real);
      res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
      res.setHeader('cache-control', 'no-cache');
      res.end(b);
    } catch (e) { res.statusCode = 404; res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow' });
  const open = async () => {
    const page = await ctx.newPage();
    await page.goto(origin, { waitUntil: 'load' });
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    return page;
  };
  try {
    await fn({ origin, ctx, open, state });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

const press = async (page, id) => page.evaluate((i) => { const el = document.getElementById(i); if (el) el.click(); }, id);
const line = async (page) => ((await page.textContent('#offlineWhy13206')) || '').trim();
const chipShown = async (page) => page.evaluate(() => { const c = document.getElementById('offlineStaleDismiss13266'); return !!(c && !c.hidden); });
async function pressAndWait(page, ms) {
  await press(page, 'offlineCheckBtn');
  // The local answer is immediate; the comparison has up to eight seconds of its own. A case that must prove NOTHING is
  // said has to outlast that clock, or a wrong implementation that answers late passes by being slower than the assertion.
  await page.waitForTimeout(ms || 5000);
}

(async function run() {
  const seen = [];
  // 1. A newer build is deployed and the page is still running the old copy: the sentence appears, and the app's own
  //    update chip agrees - so the guard proves the fact rather than assuming it.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    assert.equal(await line(page), '', 'case 1: a whole young copy says nothing before the deploy');
    state.newer = true;
    await pressAndWait(page);
    const said = await line(page);
    assert.equal(said, OLD_SENTENCE, 'case 1: a newer build deployed behind a young copy is named, got ' + JSON.stringify(said));
    assert.equal(await chipShown(page), true, 'case 1: the dismissal control is offered with the sentence');
    await press(page, 'updateCheckBtn');
    await page.waitForTimeout(5000);
    const chipMsg = ((await page.textContent('#updateCheckMsg')) || '').trim();
    assert.match(chipMsg, /new version is ready/i, 'case 1: the update chip on the same row agrees, got ' + JSON.stringify(chipMsg));
    seen.push('1 newer build says so, and the update chip agrees');
  });
  // 2. Same build on both sides: the readiness check stays quiet, so the sentence cannot become a nag.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    state.docFetches = 0;
    await pressAndWait(page, 11000);
    assert.equal(await line(page), '', 'case 2: the deployed build is the running build, so nothing is said');
    assert.equal(await chipShown(page), false, 'case 2: and the dismissal control stays hidden');
    seen.push('2 same build stays quiet');
  });
  // 3. The comparison cannot tell - the origin refuses the document - so the check stays quiet rather than guessing, and
  //    the age rule is untouched: silent when the copy is young, speaking when the device's own record is eight days old.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    state.refuseDoc = true;
    await pressAndWait(page, 11000);   // outlast the comparison's own eight-second clock: silence has to be real silence
    assert.equal(await line(page), '', 'case 3: a comparison that cannot tell says nothing, it does not guess');
    // Age the copy the way the device does: the worker keeps the moment in the cache, so the guard writes that record.
    await page.evaluate(async ({ cacheName, tookPath }) => {
      const c = await caches.open(cacheName);
      await c.put(tookPath, new Response(String(Date.now() - 8 * 24 * 3600 * 1000), { headers: { 'content-type': 'text/plain' } }));
    }, { cacheName: CACHE_NAME, tookPath: TOOK_PATH });
    await pressAndWait(page);
    assert.equal(await line(page), OLD_SENTENCE, 'case 3: with the comparison unable to run, an eight-day-old copy still says the age sentence');
    seen.push('3 a comparison that cannot tell keeps the age rule');
  });
  // 4. Dismissal: the sentence can be put away, and it stays away for that build.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    state.newer = true;
    await pressAndWait(page);
    assert.equal(await line(page), OLD_SENTENCE, 'case 4: the sentence is up before it is dismissed');
    await press(page, 'offlineStaleDismiss13266');
    await page.waitForTimeout(600);
    assert.equal(await line(page), '', 'case 4: dismissing clears the sentence');
    assert.equal(await chipShown(page), false, 'case 4: and puts the control away');
    await pressAndWait(page);
    assert.equal(await line(page), '', 'case 4: a later press in the same session does not bring it back for this build');
    seen.push('4 dismissal still silences it for that build');
  });
  // 5. Once per load: two presses compare once, so the check costs one request per page, not one per press.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    state.newer = true;
    state.docFetches = 0;
    await pressAndWait(page);
    const after1 = state.docFetches;
    await pressAndWait(page);
    const after2 = state.docFetches;
    assert.equal(after2, after1, 'case 5: the second press re-reads the answer it already has, fetches ' + after1 + ' then ' + after2);
    assert.ok(after1 <= 1, 'case 5: the first press compared at most once, fetches ' + after1);
    seen.push('5 the comparison runs once per load');
  });
  for (const s of seen) console.log('  ok :', s);
  console.log('round 13358: the readiness check asks whether a newer build is deployed');
})().catch((e) => { console.error('FAIL', e && e.message); process.exit(1); });
