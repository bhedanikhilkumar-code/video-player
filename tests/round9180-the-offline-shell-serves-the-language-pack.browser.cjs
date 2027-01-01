// Run with: node tests/round9180-the-offline-shell-serves-the-language-pack.browser.cjs
//
// The build moves the Hindi and Gujarati rows out of app-1 into lang-<lang>.<hash>.js packs, and the packs are not named
// in the shell's saved list - they are fetched by name when a language is chosen. So the question this pins is whether a
// pack that was used once is there when the network is not: the shell must save it on the first fetch (write-through,
// the same shape it uses for the app scripts) and serve it from the cache afterwards.
//
// Proved on the built artifact: install, one switch online (the pack is fetched and must land in the cache), then the
// network goes down and the same switch has to work from the cache alone, with the pack's own rows in memory.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const DIST = path.join(root, 'dist', 'video-player');
execFileSync('node', [path.join(root, 'scripts', 'package-static.mjs')], { cwd: root, stdio: 'pipe' });
const page = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const packs = [...page.matchAll(/<meta\s+name="vp-lang-[a-z]{2}"\s+content="([^"]+)"/g)].map((m) => '/' + m[1]);
assert.equal(packs.length, 2, 'the page names both packs');
const PORT = 8503;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(DIST, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    // The worker's install refuses a shell entry that is not the page, a manifest or an image, so this server has to
    // answer with the real type for each: a .png served as octet-stream fails the install, not the app.
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript'
      : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.svg') ? 'image/svg+xml'
      : file.endsWith('.png') ? 'image/png' : file.endsWith('.ico') ? 'image/x-icon' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const steps = [];
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const origin = 'http://localhost:' + PORT;
    await context.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    const asked = [];
    p.on('request', (r) => { if (/\/lang-[a-z]{2}\./.test(r.url())) asked.push(r.url()); });
    await p.goto(origin + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const installed = await p.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      return Promise.race([navigator.serviceWorker.ready.then((r) => !!(r && r.active)), new Promise((res) => setTimeout(() => res(false), 20000))]);
    });
    assert.equal(installed, true, 'the worker installs against the built page');
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });

    // One switch online: the pack is fetched, and the shell must keep it.
    await p.evaluate(() => document.getElementById('langBtn').click());
    await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 30000 });
    const cachedOnline = await p.evaluate(async () => {
      const found = [];
      for (const key of await caches.keys()) for (const req of await (await caches.open(key)).keys()) if (/\/lang-/.test(req.url)) found.push(new URL(req.url).pathname);
      return found;
    });
    assert.deepEqual(cachedOnline, [new URL(asked[0]).pathname], 'the pack that was fetched is saved by the shell');
    steps.push('online switch saved ' + cachedOnline[0] + ' in the shell cache');

    // The network goes down. The same switch has to work from the cache alone, with the pack's rows in memory.
    await context.setOffline(true);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.evaluate(() => window.__vpSetLangOnce('hi'));
    await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 30000 });
    const offline = await p.evaluate(() => ({
      keys: window.__vpLangPacks && window.__vpLangPacks.hi ? Object.keys(window.__vpLangPacks.hi).length : 0,
      sample: window.__vpLangPacks && window.__vpLangPacks.hi ? window.__vpLangPacks.hi['Daily average'] : null,
      lang: document.documentElement.lang
    }));
    assert.equal(offline.lang, 'hi', 'offline the document switches to Hindi');
    assert.ok(offline.keys > 10000, 'offline the pack itself came back from the cache (' + offline.keys + ' rows)');
    assert.equal(offline.sample, 'दैनिक औसत', 'and it carries the rows the app file no longer has: ' + JSON.stringify(offline.sample));
    // The page still asks for the pack - the loader creates a script element - so the count of requests is not the
    // question. The question is where the bytes came from: with the network down, a resource entry with transferSize 0
    // is a copy the worker answered from the cache, not a fetch.
    const transfers = await p.evaluate(() => performance.getEntriesByType('resource')
      .filter((e) => /\/lang-[a-z]{2}\./.test(e.name))
      .map((e) => ({ name: e.name.split('/').pop(), transferSize: e.transferSize, encodedBodySize: e.encodedBodySize })));
    assert.ok(transfers.length >= 1, 'the offline switch did ask for the pack');
    assert.deepEqual(transfers.filter((t) => t.transferSize !== 0), [], 'every pack byte came from the cache: ' + JSON.stringify(transfers));
    steps.push('offline switch: pack from cache with ' + offline.keys + ' rows, "Daily average" -> ' + JSON.stringify(offline.sample) + ', zero bytes over the network');
    await context.close();
    console.log('PASS the offline shell serves the language pack:\n  ' + steps.join('\n  '));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
