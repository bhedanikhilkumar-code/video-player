// Run with: node tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs
//
// Round 9156: the service worker's install check and the shell it saves are proved against
// the document this repo actually serves, not a stub. Three unit tests stubbed fetch so that
// "/" returned the exact string the worker was looking for, then asserted the worker accepted
// it - a fixture that cannot fail. When round 9353 moved the app's script out of the page into
// content-hashed app-*.js files, the worker began refusing to install on every load and the app
// lost its offline shell, with every test green.
//
// So nothing here is written down twice: the scripts are read out of index.html, the bytes come
// off disk, and the assertions compare the cache against the page.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const document = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...document.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)]
  .map(m => m[1].trim().replace(/^\.\//, ''))
  .filter(src => /^\/?app-[^/]+\.js$/.test(src))
  .map(src => (src.charAt(0) === '/' ? src : '/' + src));
assert.ok(scripts.length > 0, 'index.html names no app-*.js file, so this test could not prove anything');
for (const src of scripts) assert.ok(fs.existsSync(path.join(root, src)), 'the page asks for a file that is not on disk: ' + src);
// Round 15544 (w12): the shell was served on a fixed port, so two runs of this guard at once - a sweep and the gate, or two
// lanes - met EADDRINUSE and the second one died in setup with a line about a busy port rather than about the app. The port is
// the operating system's to pick now, and the route and both loads read the port it actually got.
let PORT = 0;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    res.setHeader('content-type', type);
    res.end(body);
  } catch { res.statusCode = 404; res.end(); }
});
(async () => {
  await new Promise(r => server.listen(0, r));
  PORT = server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext(), page = await context.newPage();
    await context.route('**/*', r => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    await page.goto('http://localhost:' + PORT);
    const installed = await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      return Promise.race([navigator.serviceWorker.ready.then(r => !!(r && r.active)), new Promise(res => setTimeout(() => res(false), 20000))]);
    });
    assert.equal(installed, true, 'the worker must install against the document this repo serves');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
    const cached = await page.evaluate(async () => {
      const name = (await caches.keys()).find(k => k.indexOf('vp-shell-') === 0);
      const cache = await caches.open(name);
      const list = (await cache.keys()).map(r => new URL(r.url).pathname);
      const saved = await cache.match('/');
      return { name, list, page: saved ? await saved.text() : '' };
    });
    assert.ok(cached.list.includes('/'), 'the shell must save the page itself (saved: ' + cached.list.join(', ') + ')');
    for (const src of scripts) assert.ok(cached.list.includes(src), 'the shell must save the script the page asks for, so the app can start offline: ' + src + ' (saved: ' + cached.list.join(', ') + ')');
    const savedNames = [...cached.page.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
    assert.deepEqual(savedNames.sort(), scripts.map(s => s.replace(/^\//, '')).sort(), 'the saved page must be the page whose scripts were saved');
    await context.setOffline(true);
    await page.goto('http://localhost:' + PORT);
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 40000 });
    const offline = await page.evaluate(() => ({ flag: window.__vpMainOk325 === true, scripts: [...document.querySelectorAll('script[src]')].map(s => new URL(s.src).pathname), body: document.body ? document.body.children.length : 0 }));
    assert.equal(offline.flag, true, 'the app must reach its ready flag with the network down');
    assert.deepEqual(offline.scripts.sort(), scripts.sort(), 'offline the page must be running the same scripts it names');
    assert.ok(offline.body > 0, 'offline the page must have a body, not an empty document');
    console.log('PASS offline shell: the worker installs against the real document, saves every script the page names (' + scripts.join(', ') + '), and the app reaches its ready flag with the network down.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
