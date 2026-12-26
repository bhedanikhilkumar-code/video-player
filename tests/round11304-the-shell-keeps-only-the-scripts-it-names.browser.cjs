// Run with: node tests/round11304-the-shell-keeps-only-the-scripts-it-names.browser.cjs
//
// Worker 14, round 11304. sw.js says of the app's own script: "A content-hashed name always holds the same bytes, so a
// saved copy is never stale: it is either the file the document asks for, or a name the document no longer mentions,
// which activate() clears along with the old cache."
//
// The second half of that is only true when CACHE is bumped. CACHE is a hand-written constant ("vp-shell-v16"), and the
// activate() sweep deletes caches whose name is not CACHE - so a deploy that ships a new app-1 bundle under the same
// CACHE name leaves the old bundle in the shell cache for good. Every deploy adds about 11 MB of dead weight to the
// device, under the same quota the offline shelf is told to stay inside, and nothing in the app ever removes it.
//
// Measured on a real https origin with a real worker: install with the tree's own bundle, then serve a document naming a
// different app-1 bundle (the same bytes under a new name, which is what a deploy is). After the next navigation the
// shell cache must hold the script the document names, and not the one it no longer mentions.
//
// The guard, shown able to fail, by name, and measured: make the prune a no-op and assertion B fails with the old
// bundle still in the cache beside the new one. A second mutation - prune every app script, not just the ones the
// document no longer names - changed nothing this test could see: the page's own script request misses the cache and
// the fetch handler saves it again, so the shell ends up right either way. That mutation wins no cascade, so it proves
// nothing and the check it was written for is not claimed here.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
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

const shellKeys = (page) => page.evaluate(async () => {
  const keys = await caches.keys();
  const shell = keys.filter((k) => k.indexOf('vp-shell-') === 0);
  const out = {};
  for (const k of shell) {
    const c = await caches.open(k);
    out[k] = (await c.keys()).map((r) => new URL(r.url).pathname).sort();
  }
  return out;
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11304-'));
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
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const oldName = (doc.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
    assert.ok(oldName, 'the tree must name an app-1 bundle');
    const before = await shellKeys(page);
    const shellName = Object.keys(before)[0];
    assert.ok(shellName, 'the worker must have installed a shell cache: ' + JSON.stringify(before));
    assert.equal(before[shellName].indexOf('/' + oldName) >= 0, true, 'the bundle the document names must be saved: ' + JSON.stringify(before));

    // A: the deploy. Same bytes, new content-hashed name, document updated, sw.js untouched - which is what every round
    // that ships a bundle does.
    const newName = 'app-1.' + require('crypto').createHash('sha1').update('round 11304 deploy').digest('hex').slice(0, 10) + '.js';
    over['/' + newName] = fs.readFileSync(path.join(root, oldName));
    over['/index.html'] = doc.split(oldName).join(newName);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction((n) => document.documentElement.outerHTML.indexOf(n) >= 0, newName, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const after = await shellKeys(page);
    const keys = after[shellName] || [];
    // B: the cache keeps what the document names, and drops what it does not.
    assert.equal(keys.indexOf('/' + newName) >= 0, true, 'the new bundle must be saved: ' + JSON.stringify(after));
    assert.equal(keys.indexOf('/' + oldName), -1, 'the bundle the document no longer names must not stay in the shell: ' + JSON.stringify(after));
    console.log('the shell keeps only the scripts it names: ' + JSON.stringify({ shell: shellName, old: oldName, now: newName, keys }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
