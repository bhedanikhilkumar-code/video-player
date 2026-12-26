// Run with: node tests/round11323-a-language-pack-used-once-works-offline.browser.cjs
//
// Worker 14, round 11323. sw.js makes a specific promise about the two deferred language packs: "a pack a person has
// used once is served from the cache with the network down; a first visit never needs one, because the default language
// ships inline in the app". Install deliberately does not download them, so the whole promise rests on the on-demand
// branch of the fetch handler saving a pack the first time the page asks for it.
//
// The deployed page is split - https://vp-player.pages.dev/ names /lang-hi.f399d095c8.js and /lang-gu.fd2bb4f87b.js
// under <meta name="vp-lang-split"> - but the repo's own index.html is not, so this test serves a split document: the
// tree's page with the two metas added, and a stand-in pack at the named address. The pack sets a marker this test can
// see, which is the honest way to ask "did the pack arrive" without reading a translation table.
//
// Measured: after one online visit in Hindi the pack is in the shell cache, and with the network down the next load
// still runs the pack.
//
// The guard, shown able to fail, by name, and measured: make the page's second ask a no-op and the run fails on "the
// pack the page used must be in the shell cache". A second mutation - ask for the pack with cache: "reload", which
// skips the worker's own cache branch - passed, because the pack reached the cache by the page's first request anyway.
// It wins no cascade, so it proves nothing and no second guard is claimed here.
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

const PACK = '/lang-hi.abcdef0123.js';

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11323-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;

  // A split page, as the deploy serves one: the tree's own document plus the metas the build adds.
  const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  over['/index.html'] = doc.replace('</head>',
    '<meta name="vp-lang-split" content="1"><meta name="vp-lang-hi" content="' + PACK.slice(1) + '"></head>');
  over[PACK] = 'window.__vpLangPacks=window.__vpLangPacks||{};window.__vpLangPacks.hi={"Settings":"सेटिंग्स"};window.__pinPackHi=1;\n';

  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });
    await page.waitForFunction(() => window.__pinPackHi === 1, null, { timeout: 30000 });

    // A: the pack the page asked for is in the shell cache, not only in the browser's HTTP cache.
    const held = await page.evaluate(async (p) => {
      const keys = await caches.keys();
      const shell = keys.filter((k) => k.indexOf('vp-shell-') === 0);
      for (const k of shell) { const c = await caches.open(k); if (await c.match(p)) return k; }
      return null;
    }, PACK);
    assert.ok(held, 'the pack the page used must be in the shell cache: ' + JSON.stringify(held));

    // B: with the network down, the next load still runs the pack.
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    const offline = await page.evaluate(() => ({ pack: window.__pinPackHi === 1, ctrl: !!(navigator.serviceWorker && navigator.serviceWorker.controller) }));
    assert.equal(offline.pack, true, 'a pack used once must load with the network down, on the same visit that used it: ' + JSON.stringify(offline));
    assert.equal(offline.ctrl, true, 'the offline load must still be served by the worker: ' + JSON.stringify(offline));
    console.log('a language pack used once works offline: ' + JSON.stringify({ shell: held, offline }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
