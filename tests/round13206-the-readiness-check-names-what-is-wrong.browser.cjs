// Round 13206 (worker 14): the readiness check names what is wrong.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };

async function withOrigin(fn, opts) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13206-'));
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
  try {
    await fn({ origin, ctx });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

const prefs = (lang) => {
  try {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-offline-told.v1', '1');
  } catch (e) {}
};

const openApp = async (origin, ctx, lang) => {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(prefs, lang || 'en');
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  return { page, errors };
};

const read = (page) => page.evaluate(() => {
  const why = document.getElementById('offlineWhy13206');
  const msg = document.getElementById('offlineCheckMsg');
  return { why: why ? String(why.textContent || '').trim() : null, msg: msg ? String(msg.textContent || '').trim() : null };
});

// The button lives in Help, which is closed on a fresh page, so the press is dispatched rather than clicked at a point on
// the screen: the handler and the sentence it produces are what this guard is about, not the way there.
const press = async (page) => {
  const hit = await page.evaluate(() => { const b = document.getElementById('offlineCheckBtn'); if (!b) return false; b.click(); return true; });
  assert.ok(hit, 'the Help card has the readiness check');
  await page.waitForTimeout(1400);
  return read(page);
};

(async () => {
  await withOrigin(async ({ origin, ctx }) => {
    const { page, errors } = await openApp(origin, ctx, 'en');
    const r = await press(page);
    assert.ok(/Offline saving is not available here/.test(String(r.why)), 'no worker: the check names it - offline saving is not available on this page: ' + JSON.stringify(r.why));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('1 no worker : ' + JSON.stringify(r.why));
    await page.close();
  }, { noWorker: true });

  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await page.evaluate(async () => { const ks = await caches.keys(); for (const k of ks) { if (k.indexOf('vp-shell-') === 0) await caches.delete(k); } });
    const r = await press(page);
    assert.equal(r.why, 'Not saved for offline yet. Open the app once with internet and check again.', 'nothing saved: the check says so instead of counting to zero: ' + JSON.stringify(r.why));
    console.log('2 nothing   : ' + JSON.stringify(r.why));
    await page.close();
  });

  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const dropped = await page.evaluate(async () => {
      const ks = await caches.keys();
      for (const k of ks) {
        if (k.indexOf('vp-shell-') !== 0) continue;
        const c = await caches.open(k);
        for (const req of await c.keys()) {
          const name = new URL(req.url).pathname;
          if (/^\/app-2\.[0-9a-f]+\.js$/.test(name)) { await c.delete(req); return name; }
        }
      }
      return null;
    });
    assert.ok(dropped, 'the guard dropped one of the scripts the saved page names: ' + JSON.stringify(dropped));
    const r = await press(page);
    assert.ok(String(r.why).indexOf(dropped) >= 0, 'the check names the exact file the saved page asks for and the device does not hold (' + dropped + '): ' + JSON.stringify(r.why));
    assert.ok(/Use Repair offline app/.test(String(r.why)), 'and the way out: ' + JSON.stringify(r.why));
    console.log('3 missing   : ' + JSON.stringify(r.why));
    await page.close();
  });

  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    const r = await press(page);
    assert.equal(r.why, '', 'a device with a whole copy adds nothing: ' + JSON.stringify(r.why));
    assert.ok(/Offline copy ready/.test(String(r.msg)), 'and the app says it is ready: ' + JSON.stringify(r.msg));
    console.log('4 healthy   : ' + JSON.stringify(r.msg));
    await page.close();
  });

  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'hi');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const missingName = await page.evaluate(async () => {
      const ks = await caches.keys();
      for (const k of ks) {
        if (k.indexOf('vp-shell-') !== 0) continue;
        const c = await caches.open(k);
        for (const req of await c.keys()) { const name = new URL(req.url).pathname; if (/^\/app-2\.[0-9a-f]+\.js$/.test(name)) { await c.delete(req); return name; } }
      }
    });
    await page.waitForFunction(() => window.T && window.T('The saved page asks for a file this device does not have: {name}. Use Repair offline app.') !== 'The saved page asks for a file this device does not have: {name}. Use Repair offline app.', null, { timeout: 20000 }).catch((e) => { throw new Error('round13206-the-readiness-check-names-what-is-wrong: the page never had the reader\'s-language wording for "The saved page asks for a file this device does not have: {name}. Use Repair offline app." within its timeout - the state this guard measures below is that wording, so a timeout here is the finding, not a slow box: ' + e.message); });
    const r = await press(page);
    assert.ok(String(r.why).indexOf('\u0938\u0947\u0935 \u0915\u093f\u092f\u093e \u092a\u0947\u091c') >= 0, 'in Hindi the sentence is the app\u2019s own words: ' + JSON.stringify(r.why));
    // The card must paint the whole sentence once: the frame, the name, and the repair phrase exactly one time.
    // A version that appended the repair phrase to a sentence that already carried it passed the loose check above,
    // so this one reads the sentence itself.
    const expected = await page.evaluate((name) => window.T('The saved page asks for a file this device does not have: {name}. Use Repair offline app.').replace('{name}', name), missingName);
    assert.equal(String(r.why), expected, 'the card paints the Hindi sentence once, with the name in it: ' + JSON.stringify(r.why));
    console.log('5 hindi     : ' + JSON.stringify(r.why));
    await page.close();
  });

  console.log('round 13206: the readiness check names what is wrong');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
