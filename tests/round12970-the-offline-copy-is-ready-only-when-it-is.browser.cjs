// Run with: node tests/round-pending-the-offline-copy-is-ready-only-when-it-is.browser.cjs
//
// Worker 14, round 12970. Measured before this round with the probe kept outside the tree, /downloads/probe-ready-lie.cjs: the offline
// readiness check says "Offline copy ready: 11/11 app files saved."; delete the very bundle the page is running from the worker's cache and
// the same check says "Offline copy ready: 10/10" - the total shrinks with the missing file, so the fraction can never show it - and with the
// site unreachable the page does not start at all. The check enumerated the cache instead of reading the page.
//
// The repair: the worker reads the cached page, takes the script names it carries and checks each by name, so a missing bundle makes the
// answer incomplete; cached scripts the page no longer names still count, and a name is never counted twice. This test holds the honest
// half as well - a healthy page must still say ready and still count every script - so the repair cannot make a working copy look broken.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const read = () => {
  const msg = document.getElementById('offlineCheckMsg');
  const repair = document.getElementById('offlineRepairBtn342');
  return {
    text: msg ? (msg.textContent || '').trim() : null,
    repair: repair ? { text: (repair.textContent || '').trim(), visible: !!repair.getBoundingClientRect().width } : null,
  };
};
// The ready sentence carries its count as a fraction and the incomplete one in words, which is what this round leaves in place: the
// sentence it changes is the one that had to name the control in the same breath.
const counts = (t) => {
  const m = /(\d+) of (\d+)/.exec(t || '') || /(\d+)\/(\d+)/.exec(t || '');
  return m ? { n: Number(m[1]), total: Number(m[2]) } : null;
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-ready-round-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-offline-told.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const press = () => page.evaluate(() => document.getElementById('offlineCheckBtn').click());
  const answered = () => page.waitForFunction(() => { const t = (document.getElementById('offlineCheckMsg') || {}).textContent || ''; return t.trim().length > 0 && !/^Checking\.\.\.$/.test(t.trim()); }, null, { timeout: 20000 });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(2500);
    await page.click('#helpHeading');
    await page.waitForFunction(() => document.getElementById('help-body').hidden === false, null, { timeout: 10000 });
    await page.waitForTimeout(300);

    // 1. The honest half: a healthy page says ready, and counts every script it names.
    const running = await page.evaluate(() => (document.querySelector('script[src*="app-1."]') || {}).getAttribute('src'));
    const bundlePath = (running || '').replace(/^\//, '');
    await press();
    await answered();
    await page.waitForTimeout(200);
    const healthy = await page.evaluate(read);
    assert.ok(/^Offline copy ready: \d+\/\d+ app files saved\./.test(healthy.text), 'a healthy page must say the copy is ready, with its count: ' + healthy.text);
    const hc = counts(healthy.text);
    assert.ok(hc && hc.n === hc.total && hc.total >= 10, 'and must count every script it holds: ' + JSON.stringify(hc));
    assert.ok(healthy.repair && healthy.repair.visible, 'the repair control is there either way: ' + JSON.stringify(healthy.repair));

    // 2. The bundle this page runs is gone from the worker's cache: the answer must stop claiming the copy is ready.
    const dropped = await page.evaluate(async (b) => {
      const path = b.replace(/^\//, '');
      const keys = await caches.keys();
      for (const k of keys) {
        const c = await caches.open(k);
        const hit = (await c.keys()).filter(r => new URL(r.url).pathname === '/' + path)[0];
        if (hit) return { cache: k, path: '/' + path, ok: await c.delete(hit) };
      }
      return { cache: null, path: '/' + path, ok: false };
    }, bundlePath);
    assert.equal(dropped.ok, true, 'the instrument must actually remove the running bundle: ' + JSON.stringify(dropped));
    await press();
    await answered();
    await page.waitForTimeout(200);
    const broken = await page.evaluate(read);
    assert.ok(/^Offline copy incomplete: \d+ of \d+ app files saved - use Repair offline app\.(?: Missing from the copy: .+)?$/.test(broken.text), 'a missing bundle must read as an incomplete copy, naming the count and the control in one breath: ' + broken.text);
    const bc = counts(broken.text);
    assert.equal(bc.total, hc.total, 'the total must not shrink with the missing file: ' + JSON.stringify(bc) + ' vs ' + JSON.stringify(hc));
    assert.equal(bc.n, hc.total - 1, 'and exactly the missing file must be counted as not saved: ' + JSON.stringify(bc));
    await page.screenshot({ path: '/downloads/offline-incomplete-run.png' });

    // 3. The control the sentence names puts it right, and the check says so.
    await page.evaluate(() => document.getElementById('offlineRepairBtn342').click());
    await page.waitForTimeout(6000);
    await press();
    await answered();
    await page.waitForTimeout(200);
    const repaired = await page.evaluate(read);
    assert.ok(/^Offline copy ready: \d+\/\d+ app files saved\./.test(repaired.text), 'after the repair the copy must be ready again: ' + repaired.text);
    const rc = counts(repaired.text);
    assert.ok(rc && rc.n === rc.total && rc.total === hc.total, 'with every file counted: ' + JSON.stringify(rc));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));

    console.log('healthy ' + JSON.stringify(hc) + ' | dropped ' + dropped.path + ' | broken ' + JSON.stringify(bc) + ' "' + broken.text.slice(0, 40) + '" | repaired ' + JSON.stringify(rc));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
