// Run with: node tests/round8730-the-stats-card-is-hindi-offline.browser.cjs
//
// The shell half was proved in round 9180 (a pack used once is served from cache with the network down). This asks the
// question a reader actually meets: with Hindi stored, the network down and the app cold-booted, is the Watch stats
// card in Hindi - whole words, no English left in it?
//
// It reuses 9180's server and its install handling deliberately, because that harness gets a worker to activate on the
// built artifact and mine did not: the app registers its worker only when location.protocol is https, so a probe that
// waits for the app to register it on a plain-HTTP origin waits for something that never happens. Here the worker is
// registered by the test, exactly as 9180 does.
//
// Readings asserted: the pack is in the shell cache by name; offline the pack is in memory; every pack byte came from
// the cache (transferSize 0); and the totals and daily-average lines carry no English word except the brand YouTube.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const DIST = path.join(root, 'dist', 'video-player');
execFileSync('node', [path.join(root, 'scripts', 'package-static.mjs')], { cwd: root, stdio: 'pipe' });
const page = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const packs = [...page.matchAll(/<meta\s+name="vp-lang-[a-z]{2}"\s+content="([^"]+)"/g)].map((m) => '/' + m[1]);
assert.equal(packs.length, 2, 'the page names both packs');
const PORT = 8517;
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
      const DAY = 86400000, d = new Date();
      const dk = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
      const back = (n) => { const y = new Date(); y.setHours(0, 0, 0, 0); y.setDate(y.getDate() - n); return y; };
      const st = { total: 6430, plays: 3, videos: { v1: { secs: 3725 }, v2: { secs: 1800 }, v3: { secs: 905 } }, days: {} };
      st.days[dk(back(0))] = 3725; st.days[dk(back(1))] = 1800; st.days[dk(back(2))] = 905;
      localStorage.setItem('vp-stats.v1', JSON.stringify(st));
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
    // the card itself, offline, in Hindi
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(500);
    const card = await p.evaluate(() => ({
      total: (document.getElementById('statsTotal') || {}).textContent || '',
      avg: (document.getElementById('statsAvg') || {}).textContent || '',
      yest: (document.getElementById('statsYest') || {}).textContent || ''
    }));
    const latin = (t) => (t.replace(/YouTube/g, '').match(/[A-Za-z]+/g) || []);
    assert.deepEqual(latin(card.total), [], 'the totals line carries no English word offline: ' + JSON.stringify(card.total));
    assert.deepEqual(latin(card.avg), [], 'the daily-average line carries no English word offline: ' + JSON.stringify(card.avg));
    assert.deepEqual(latin(card.yest), [], 'the yesterday line carries no English word offline: ' + JSON.stringify(card.yest));
    assert.match(card.total, /47/, 'the totals line still carries its figure: ' + JSON.stringify(card.total));
    steps.push('offline card: ' + JSON.stringify(card.total) + ' / ' + JSON.stringify(card.avg));
    await context.close();
    console.log('PASS the stats card is Hindi offline:\n  ' + steps.join('\n  '));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
