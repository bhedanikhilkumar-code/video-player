// Round 13185 (worker 14): the device says how old the offline copy on it is.
//
// The build line answers "which build am I on". It does not answer "is this copy a week old", which is the question a
// person actually has when an update is misbehaving. The worker owns the cache, so the worker is where the time is
// recorded: when it caches the document it hands the moment to every open page, and the page keeps it. A device that has
// never been told says so - it does not show a zero or today's date.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const KEY = 'vp-updated13185.v1';

async function withOrigin(fn, opts) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13185-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    try {
      const b = fs.readFileSync(path.join(root, p));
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: (opts && opts.noWorker) ? 'block' : 'allow' });
  const kill = () => { try { server.closeAllConnections(); } catch (e) {} try { server.close(); } catch (e) {} };
  try {
    await fn({ origin, ctx, kill });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

// The language goes in as an argument: addInitScript serialises the function, so a captured variable arrives undefined.
const prefs = (lang) => {
  try {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-offline-told.v1', '1');
  } catch (e) {}
};

const lineOf = (page) => page.evaluate(() => {
  const el = document.getElementById('updatedLine13185');
  return el ? String(el.textContent || '').trim() : null;
});

const openApp = async (origin, ctx, lang) => {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(prefs, lang || 'en');
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  return { page, errors };
};

(async () => {
  // ---- 1. a device that cannot answer says so - never a zero, never today -------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page, errors } = await openApp(origin, ctx, 'en');
    await page.waitForTimeout(1500);
    const line = await lineOf(page);
    assert.equal(line, 'Update time not known yet', 'a device with no worker to ask says it does not know, rather than a zero or today: ' + JSON.stringify(line));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('1 unknown : ' + JSON.stringify(line));
    await page.close();
  }, { noWorker: true });

  // ---- 2. once the worker has taken the document, the page keeps the moment it was told ------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2500);
    const stored = await page.evaluate((k) => localStorage.getItem(k), KEY);
    assert.ok(stored && Number(stored) > 0, 'the page kept the moment the worker handed over: ' + JSON.stringify(stored));
    assert.ok(Math.abs(Date.now() - Number(stored)) < 120000, 'and it is the moment of this load, not a made-up number: ' + String(Date.now() - Number(stored)) + ' ms old');
    const line = await lineOf(page);
    assert.ok(line && /^Offline copy updated just now$/.test(line), 'the line says the copy was taken just now: ' + JSON.stringify(line));
    console.log('2 updated : ' + JSON.stringify(line) + ' | stored ' + stored);
    await page.close();
  });

  // ---- 3. the line reads the record, not the clock ---------------------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    // A device that took this copy three hours ago: the record in the worker's cache and the page's copy of it are both
    // three hours old, which is what the worker would have left behind then.
    await page.evaluate(async (at) => {
      const keys = await caches.keys();
      for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); await c.put('/__took13185', new Response(String(at), { headers: { 'content-type': 'text/plain' } })); } }
      try { localStorage.setItem('vp-updated13185.v1', String(at)); } catch (e) {}
    }, Date.now() - 3 * 3600 * 1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    const line = await lineOf(page);
    assert.equal(line, 'Offline copy updated 3 h ago', 'a record three hours old reads three hours old - the line is not the clock: ' + JSON.stringify(line));
    console.log('3 old     : ' + JSON.stringify(line));
    await page.close();
  });

  // ---- 4. in Hindi the line uses the app's own words ---------------------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'hi');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await page.evaluate(async (at) => {
      const keys = await caches.keys();
      for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); await c.put('/__took13185', new Response(String(at), { headers: { 'content-type': 'text/plain' } })); } }
      try { localStorage.setItem('vp-updated13185.v1', String(at)); } catch (e) {}
    }, Date.now() - 3 * 3600 * 1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.T && window.T('Offline copy updated {when}') !== 'Offline copy updated {when}', null, { timeout: 20000 }).catch((e) => { throw new Error('round13185-the-copy-says-how-old-it-is: the page never had the reader\'s-language wording for "Offline copy updated {when}" within its timeout - the state this guard measures below is that wording, so a timeout here is the finding, not a slow box: ' + e.message); });
    await page.waitForTimeout(600);
    const line = await lineOf(page);
    assert.ok(line && line.indexOf('\u0911\u095e\u0932\u093e\u0907\u0928 \u0915\u0949\u092a\u0940') >= 0, 'in Hindi the line uses the app\u2019s word for an offline copy: ' + JSON.stringify(line));
    assert.ok(/3 \u0918\u0902\u091f\u0947 \u092a\u0939\u0932\u0947/.test(String(line)), 'and the app\u2019s own wording for three hours ago: ' + JSON.stringify(line));
    console.log('4 hindi   : ' + line);
    await page.close();
  });

  // ---- 5. offline, where the question matters most: the page cannot be told, so it asks -----------------------------
  await withOrigin(async ({ origin, ctx, kill }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await page.evaluate(async (at) => {
      const keys = await caches.keys();
      for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); await c.put('/__took13185', new Response(String(at), { headers: { 'content-type': 'text/plain' } })); } }
      try { localStorage.setItem('vp-updated13185.v1', String(at)); } catch (e) {}
    }, Date.now() - 5 * 3600 * 1000);
    kill();
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const line = await lineOf(page);
    assert.equal(line, 'Offline copy updated 5 h ago', 'offline - when the age of the copy matters most - the page still says it, from the record rather than from a message it cannot receive: ' + JSON.stringify(line));
    console.log('5 offline : ' + JSON.stringify(line));
    await page.close();
  });

  // ---- 6. the record outlives the page's own copy of it: the worker is the source, not the browser's storage ---------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await page.evaluate(async (at) => {
      const keys = await caches.keys();
      for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); await c.put('/__took13185', new Response(String(at), { headers: { 'content-type': 'text/plain' } })); } }
      try { localStorage.removeItem('vp-updated13185.v1'); } catch (e) {}
    }, Date.now() - 7 * 3600 * 1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2500);
    const line = await lineOf(page);
    assert.equal(line, 'Offline copy updated 7 h ago', 'with the page own copy gone, the worker record still answers - the record is the source, the browser storage only a shortcut: ' + JSON.stringify(line));
    console.log('6 no local: ' + JSON.stringify(line));
    await page.close();
  });

  console.log('round 13185: the copy says how old it is');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
