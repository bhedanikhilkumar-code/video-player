// Run with: node tests/round9173-the-other-languages-arrive-when-asked.browser.cjs
//
// Round 13247: a switch downloads its pack once. The warm round 11323 added after the script loads asked for the
// same pack a second time whenever a worker already controlled the page - which is the case where the worker has
// already saved the bytes it served. This guard counts each URL, not the total, so a second fetch for the same
// pack fails it.//
// Two of the three languages ship as packs named in the page (scripts/split-languages.mjs, wired into the build). This
// test drives the four things that make that safe, on the built artifact served the way the deploy serves it:
//
//   1. a first visit in English never asks for a pack at all;
//   2. a switch to Hindi asks once and the UI repaints in Hindi;
//   3. with the network down the page boots and switches from the pack the worker cached, with no request at all;
//   4. a switch whose pack does not arrive says so and leaves the page in the language it was already in.
//
// The app only registers its worker over https, so this test registers it explicitly, as round 9156's test does.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const DIST = path.join(root, 'dist', 'video-player');
execFileSync('node', [path.join(root, 'scripts', 'package-static.mjs')], { cwd: root, stdio: 'pipe' });

const page = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const packs = [...page.matchAll(/<meta\s+name="vp-lang-[a-z]{2}"\s+content="([^"]+)"/g)].map((m) => '/' + m[1]);
assert.equal(packs.length, 2, 'the page names both language packs');
for (const pack of packs) assert.ok(fs.existsSync(path.join(DIST, pack)), 'the named pack exists: ' + pack);

const PORT = 8473;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(DIST, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'content-length': String(body.length) });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
const label = (p) => p.evaluate(() => document.getElementById('statsBtn').textContent.trim());
const ENGLISH = '📊 Stats';

(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const origin = 'http://localhost:' + PORT;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const steps = [];
  const freshContext = async () => {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    await context.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    return context;
  };
  try {
    // 1, 2 and 3: one browser profile, two visits and one offline visit.
    {
      const context = await freshContext();
      const p = await context.newPage();
      const asked = [];
      const errors = [];
      p.on('request', (r) => { if (/\/lang-[a-z]{2}\./.test(r.url())) asked.push(r.url()); });
      // Round 10491 (w2): "asks for nothing" was measured as "fires no request event", and a request event fires even
      // when the service worker answers it from its own cache - so a correct offline load was counted as network egress.
      // The sentence means the pack came from the worker, and that is what this reads now: the pack the cold load used
      // is in the worker's cache, and the page is in Hindi with the network down. A response listener cannot say this -
      // Playwright reports no response event for a request the worker answers - so the cache is asked directly.
      const inWorkerCache = (path) => p.evaluate(async (pth) => {
        for (const name of await caches.keys()) {
          const c = await caches.open(name);
          if (await c.match(pth)) return true;
        }
        return false;
      }, path);
      p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));

      await p.goto(origin + '/');
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      const first = await label(p);
      assert.equal(asked.length, 0, 'a first visit asks for no language pack (asked: ' + asked.join(', ') + ')');
      assert.equal(first, ENGLISH, 'the first paint is in the default language');
      steps.push('first visit: "' + first + '", no pack requested');

      const installed = await p.evaluate(async () => {
        await navigator.serviceWorker.register('/sw.js');
        return Promise.race([navigator.serviceWorker.ready.then((r) => !!(r && r.active)), new Promise((res) => setTimeout(() => res(false), 20000))]);
      });
      assert.equal(installed, true, 'the worker installs against the built page');
      await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
      await p.reload();
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      assert.equal(asked.length, 0, 'a controlled English visit still asks for no pack');
      assert.equal(await label(p), ENGLISH, 'the controlled visit paints in the default language');

      await p.evaluate(() => document.getElementById('langBtn').click());
      await p.waitForFunction(() => document.getElementById('statsBtn').textContent.trim() !== '📊 Stats', null, { timeout: 30000 });
      const hindi = await label(p);
      assert.equal(asked.length, 1, 'one switch asks for exactly one pack (asked: ' + asked.length + ')');
      // Round 13247: the count above was 1 while the same pack was downloaded twice - one request for the script and
      // one warm fetch beside it - because both carry the same URL and only the total was asserted. What matters is
      // that no pack is asked for twice.
      assert.equal(new Set(asked).size, asked.length, 'no pack is asked for twice for one switch (asked: ' + asked.join(', ') + ')');
      assert.match(hindi, /[\u0900-\u097F]/, 'the label repaints in Devanagari: ' + hindi);
      const saved = await p.evaluate(async () => {
        const found = [];
        for (const key of await caches.keys()) for (const req of await (await caches.open(key)).keys()) if (/\/lang-/.test(req.url)) found.push(new URL(req.url).pathname);
        return found;
      });
      assert.deepEqual(saved, [new URL(asked[0]).pathname], 'the worker cached the pack it served, and only that one');
      steps.push('switch online: one request for ' + new URL(asked[0]).pathname.split('/').pop() + ', label "' + hindi + '", worker saved it');

      // Both packs, one use each, while the network is up: this is what a real visitor who tries both languages gets.
      await p.evaluate(() => document.getElementById('langBtn').click());   // hi -> gu
      await p.waitForFunction(() => /[\u0A80-\u0AFF]/.test(document.getElementById('statsBtn').textContent), null, { timeout: 30000 });
      const gujarati = await label(p);
      assert.equal(asked.length, 2, 'the second language asks for its own pack, once (asked: ' + asked.length + ')');
      assert.equal(new Set(asked).size, asked.length, 'and neither pack was asked for twice (asked: ' + asked.join(', ') + ')');
      await p.evaluate(() => document.getElementById('langBtn').click());   // gu -> en
      await p.waitForFunction(() => document.getElementById('statsBtn').textContent.trim() === '📊 Stats', null, { timeout: 30000 });
      steps.push('switch to Gujarati: "' + gujarati + '", one more request');

      // 3: the network is down. Nothing is fetched, so both languages have to come from the worker.
      await context.setOffline(true);
      const before = asked.length;
      await p.evaluate(() => document.getElementById('langBtn').click());   // en -> hi
      await p.waitForFunction(() => /[\u0900-\u097F]/.test(document.getElementById('statsBtn').textContent), null, { timeout: 30000 });
      const offlineHindi = await label(p);
      await p.evaluate(() => document.getElementById('langBtn').click());   // hi -> gu
      await p.waitForFunction(() => /[\u0A80-\u0AFF]/.test(document.getElementById('statsBtn').textContent), null, { timeout: 30000 });
      const offlineGu = await label(p);
      assert.equal(asked.length, before, 'offline neither switch makes a request');
      steps.push('network down, page already open: English -> Hindi ("' + offlineHindi + '") -> Gujarati ("' + offlineGu + '") with zero requests');

      // and a cold offline load with a non-default language saved
      await p.evaluate(() => { const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); prefs.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs)); });
      await p.reload();
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      const offlineBoot = await label(p);
      assert.match(offlineBoot, /[\u0900-\u097F]/, 'offline the page boots in Hindi from the cached pack: ' + offlineBoot);
      // Round 10491 (w2): the sentence this asserts is "no network egress", so it reads where the pack came from
      // rather than whether a request happened. A cache hit is the worker doing its job; a pack that is not cached
      // offline is the failure the original line was reaching for.
      const packPath = new URL(asked[asked.length - 1]).pathname;
      assert.equal(await inWorkerCache('/lang-zz.not-a-pack.js'), false, 'the check reports a pack that is not cached');
      assert.equal(await inWorkerCache(packPath), true, 'and finds the pack the cold load used: ' + packPath);
      steps.push('network down, cold load with Hindi saved: boots in "' + offlineBoot + '" from the worker cache');
      assert.deepEqual(errors, [], 'no page errors');
      await context.close();
    }

    // 4: a pack that does not arrive says so and leaves the page where it was.
    {
      const context = await freshContext();
      await context.route('**/lang-*.js', (r) => r.abort());
      const p = await context.newPage();
      await p.goto(origin + '/');
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      await p.evaluate(() => document.getElementById('langBtn').click());
      await p.waitForFunction(() => {
        const toast = document.getElementById('vpToast');
        return !!toast && /Could not load that language/.test(toast.textContent);
      }, null, { timeout: 20000 });
      const after = await label(p);
      assert.equal(after, ENGLISH, 'a pack that fails leaves the page in the language it was in');
      const pref = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1')).lang);
      assert.equal(pref, 'en', 'and leaves the saved preference alone');
      steps.push('pack unavailable: a toast says so, label stays "' + after + '", preference stays ' + pref);
      await context.close();
    }

    console.log('PASS the other languages arrive when asked: ' + packs.join(' and ') + '\n  ' + steps.join('\n  '));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
