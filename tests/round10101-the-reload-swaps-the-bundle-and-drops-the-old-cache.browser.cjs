// Run with: node tests/round10101-the-reload-swaps-the-bundle-and-drops-the-old-cache.browser.cjs
//
// Worker 14, round 10101. The update chip tells a person "A new version is ready - reload the page to use it." This
// measures the whole claim on a real https origin with a real worker: the sentence appears, the page is still running the
// old bundle when it appears (which is what makes the reload the next step), the reload serves the NEW bundle, and the
// old shell cache is gone afterwards, leaving the new one (both names read from sw.js).
//
// The server serves v1 until the chip is clicked and v2 afterwards, so the update is a real one: /sw.js changes bytes
// and index.html names a different app-1 bundle.
//
// The guard, shown able to fail: drop `return self.skipWaiting()` from the install handler and the new worker waits, so
// activate never runs its cleanup and the OLD shell cache survives the reload - the last assertion fails, measured with
// caches ["vp-shell-v16","vp-thumbs-v1","vp-shell-v17"] after the reload. Bump nothing in /sw.js and the chip says
// "You have the latest version." instead, so assertion 1 fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
// Round 8927: this was a hardcoded '/downloads/vp', so the guard was red in every clone that is not that one box - the
// worst kind of red, because it teaches every lane that red is normal. The tree is the one the test lives in, the same
// rule the harness uses.
const root = path.resolve(__dirname, '..');
const T0 = Date.now();
const say = (m) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1) + 's] ' + m);
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const html0 = fs.readFileSync(root + '/index.html', 'utf8');
const bundle0 = (html0.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
const sw0 = fs.readFileSync(root + '/sw.js', 'utf8');
// Round 14725 (w19): the shell cache's name is sw.js's, not this guard's. The guard pinned "vp-shell-v16" and
// "vp-shell-v17" while sw.js moved on to v31, so the v2 it served carried v1's own cache name - there was no real
// update to watch - and the first assertion failed on a fresh main with the cache the browser really had
// (["vp-shell-v31","vp-thumbs-v1"]). The two names come from sw.js now, the same way round 13159 and 14205 fixed the
// two other guards that had pinned it.
const CACHE0 = (sw0.match(/var CACHE = "([^"]+)"/) || [])[1];
if (!CACHE0) throw new Error('sw.js must declare its shell cache name in `var CACHE`');
const CACHE1 = CACHE0.replace(/(\d+)$/, (m) => String(Number(m) + 1));
if (CACHE1 === CACHE0) throw new Error('the shell cache name must end in a number this guard can bump: ' + CACHE0);
const bundleSrc = fs.readFileSync(root + '/' + bundle0, 'utf8');
const NEWB = 'app-1.zzzzzzzzzz.js';
let V = 1;
function body(p) {
  if (p === '/' || p === '/index.html') return { type: 'text/html', data: V === 1 ? html0 : html0.split(bundle0).join(NEWB) };
  if (p === '/sw.js') return { type: 'application/javascript', data: V === 1 ? sw0 : sw0.split('var CACHE = "' + CACHE0 + '"').join('var CACHE = "' + CACHE1 + '"') };
  if (p === '/' + NEWB) return { type: 'application/javascript', data: bundleSrc + '\n;window.__vpV2 = true;\n' };
  try { const f = path.join(root, p); return { type: TYPES[path.extname(f)] || 'application/octet-stream', data: fs.readFileSync(f) }; } catch (e) { return null; }
}
function serve(req, res) {
  const host = String(req.headers.host || '').split(':')[0];
  if (/^i\d*\.ytimg\.com$/.test(host) || host === 'img.youtube.com') {
    res.setHeader('content-type', 'image/png'); res.setHeader('access-control-allow-origin', '*'); return res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64'));
  }
  const url = new URL(req.url, 'http://localhost');
  const b = body(decodeURIComponent(url.pathname));
  if (!b) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', b.type);
  res.setHeader('cache-control', 'no-cache');
  res.end(b.data);
}
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-upd-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,DNS:i.ytimg.com'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const origin = 'https://localhost:' + port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); } catch (e) {}
  });
  const page = await ctx.newPage();
  const scripts = () => page.evaluate(() => Array.from(document.scripts).map(s => s.src.split('/').pop()));
  const cacheNames = () => page.evaluate(() => caches.keys());
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    const before = { scripts: await scripts(), caches: await cacheNames() };
    assert.equal(before.scripts.includes(bundle0), true, 'v1 must be the bundle on the page before the update: ' + JSON.stringify(before.scripts.filter(Boolean)));
    assert.equal(before.caches.includes(CACHE0), true, 'v1 must have its own shell cache: ' + JSON.stringify(before.caches));

    V = 2;
    await page.evaluate(() => document.getElementById('updateCheckBtn').click());
    const prompt = await page.waitForFunction(() => {
      const m = document.getElementById('updateCheckMsg');
      return m && /new version is ready/i.test(m.textContent) ? m.textContent.trim() : false;
    }, null, { timeout: 25000 }).then(h => h.jsonValue()).catch(() => null);
    assert.equal(prompt, 'A new version is ready - reload the page to use it.', 'the chip must say a new version is ready: ' + JSON.stringify(prompt));

    const pending = { scripts: await scripts(), v2Global: await page.evaluate(() => !!window.__vpV2), caches: await cacheNames() };
    assert.equal(pending.scripts.includes(bundle0), true, 'the running page must still be the old bundle before the reload: ' + JSON.stringify(pending));
    assert.equal(pending.v2Global, false, 'the new bundle must not already be running: ' + JSON.stringify(pending));
    assert.equal(pending.caches.includes(CACHE1), true, 'the new shell must be saved before the reload: ' + JSON.stringify(pending.caches));

    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const after = { scripts: await scripts(), v2Global: await page.evaluate(() => !!window.__vpV2), caches: await cacheNames() };
    assert.equal(after.scripts.includes(NEWB), true, 'the reload must serve the NEW bundle: ' + JSON.stringify(after.scripts.filter(Boolean)));
    assert.equal(after.v2Global, true, 'the new bundle must be the one running after the reload: ' + JSON.stringify(after));
    assert.equal(after.caches.includes(CACHE1), true, 'the new shell cache must survive the reload: ' + JSON.stringify(after.caches));
    assert.equal(after.caches.includes(CACHE0), false, 'the old shell cache must be gone after the reload: ' + JSON.stringify(after.caches));

    console.log('the reload swaps the bundle and drops the old cache: ' + JSON.stringify({ before: before.scripts.filter(Boolean), prompt, pending: pending.caches, after: after.scripts.filter(Boolean), caches: after.caches }));
  } finally {
    await ctx.close(); await browser.close(); await new Promise(r => server.close(r)); fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { say('FAIL ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
