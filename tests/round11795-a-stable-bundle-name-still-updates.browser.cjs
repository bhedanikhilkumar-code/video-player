// Round 11795 (worker 4), from main: the worker served the app's scripts from its cache first, on the promise written beside that
// branch - "a content-hashed name always holds the same bytes, so a saved copy is served first". The moment the bundle's name is
// stable that promise is false: every device would keep the first copy it ever saw until the cache was cleared, and a deploy would
// never arrive. The scripts get the shape the navigation already has: network first, a stall past four seconds falls back to the
// saved copy, and the network request keeps going so the next load is fresh.
//
// What this drives, and what it does not: the real sw.js, unmodified, loaded in a real page on the app's own origin, and its own
// fetch listener called with a real Request for the real bundle path against a real CacheStorage and a real network. The two
// cases are the two promises the branch makes - a deploy behind the same name arrives, and a stalled network still hands the page
// a working shell. It does not re-test the browser's registration and activation, which this round does not change. The page is
// driven directly because Chromium drops a service-worker registration when the worker's install cannot complete, and this
// worker's install caches the whole shell (five bundles), which does not finish under a test server; that is why the listener is
// called here rather than a registered worker.
const assert = require('node:assert/strict');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(root).find(f => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundle, 'the tree carries an app-1 bundle');
const bundlePath = '/' + bundle;
const realBytes = fs.readFileSync(path.join(root, bundle), 'utf8');
const swSource = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const staleBody = 'STALE-COPY-' + 'x'.repeat(64);

let delayMs = 0;
let bundleHits = 0;

function certs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swcert-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'k.pem'),
    '-out', path.join(dir, 'c.pem'), '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'],
    { stdio: 'ignore' });
  return { key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) };
}

(async () => {
  const srv = https.createServer(certs(), (q, r) => {
    const p = new URL(q.url, 'http://local').pathname;
    const send = (body, type) => { r.setHeader('Content-Type', type); r.setHeader('Cache-Control', 'no-store'); r.end(body); };
    if (p === '/blank.html') return send('<!doctype html><title>h</title><p>h', 'text/html');
    if (p === '/sw.js') return send(swSource, 'application/javascript');
    if (p === bundlePath) {
      bundleHits += 1;
      const body = fs.readFileSync(path.join(root, bundle));
      if (delayMs) return setTimeout(() => send(body, 'application/javascript'), delayMs);
      return send(body, 'application/javascript');
    }
    r.writeHead(404); r.end();
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('https://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  // One case: the worker's fetch listener answers a request for the bundle while the cache holds a stale copy of it.
  const ask = async (page, primeStale) => page.evaluate(async ({ bundlePath, staleBody, primeStale }) => {
    const src = await (await fetch('/sw.js')).text();
    const cacheName = /var CACHE = "([^"]+)"/.exec(src);
    if (!cacheName) throw new Error('sw.js no longer names its cache');
    const listeners = {};
    const selfStub = {
      addEventListener: (t, f) => { listeners[t] = f; },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve(), matchAll: () => Promise.resolve([]) },
      registration: { scope: '/', showNotification: () => Promise.resolve() },
      location: location,
    };
    // eslint-disable-next-line no-new-func
    new Function('self', 'caches', 'fetch', 'Request', 'Response', 'URL', 'Headers', 'location', src)(
      selfStub, caches, fetch.bind(window), Request, Response, URL, Headers, location);
    if (typeof listeners.fetch !== 'function') throw new Error('sw.js registers no fetch listener');

    const cache = await caches.open(cacheName[1]);
    if (primeStale) await cache.put(new Request(bundlePath), new Response(staleBody, { headers: { 'content-type': 'application/javascript' } }));

    const ev = {
      request: new Request(location.origin + bundlePath),
      waits: [],
      respondWith(p) { this.answered = p; },
      waitUntil(p) { this.waits.push(p); },
    };
    const t0 = Date.now();
    listeners.fetch(ev);
    if (!ev.answered) throw new Error('the listener did not answer a request for the app bundle');
    const res = await ev.answered;
    const body = await res.text();
    return { ms: Date.now() - t0, ok: !!res.ok, len: body.length, head: body.slice(0, 40), stale: body === staleBody };
  }, { bundlePath, staleBody, primeStale });

  try {
    const ctx = await br.newContext({ ignoreHTTPSErrors: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    await page.goto(origin + '/blank.html', { waitUntil: 'domcontentloaded' });

    // Case one: the cache holds a stale copy and the network holds the real bundle. A deploy behind the same name arrives only if
    // the network is asked.
    bundleHits = 0;
    const fresh = await ask(page, true);
    assert.ok(bundleHits >= 1, 'the page asked the network for the bundle, which is how changed bytes behind a stable name '
      + 'arrive; a cache-first worker asks zero times: ' + bundleHits + ' requests');
    assert.ok(!fresh.stale, 'the answer is the bundle the network has now, not the saved copy the cache held');
    assert.equal(fresh.head, realBytes.slice(0, 40), 'and it is the real bundle');
    assert.ok(fresh.ok, 'the answer is a usable response');

    // Case two: the network hangs past the fallback window and the page still gets a working shell.
    delayMs = 6000;
    await new Promise(r => setTimeout(r, 800));   // let the previous case's background cache write settle first
    const stalled = await ask(page, true);
    assert.ok(stalled.stale, 'a bundle request that stalls past the fallback window still answers with the saved copy');
    assert.ok(stalled.ms >= 3000 && stalled.ms < 5600, 'and answers inside the fallback window rather than waiting out the '
      + 'stall: ' + stalled.ms + ' ms');

    console.log('PASS the next load asks the network for the bundle (' + fresh.len + ' bytes from the network) and a stalled '
      + 'one still answers with the saved copy in ' + stalled.ms + ' ms');
  } finally {
    await br.close().catch(() => {});
    srv.close();
  }
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
