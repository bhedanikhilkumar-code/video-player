// GUARD-BUDGET: 150 s - two cases, each its own browser and its own https origin.
// Round 13838 (worker 14): a library that already had content keeps what was added to it across a reload.
//
// Nothing about the app was wrong when this round was opened. The loss it was opened for was the probe's own
// fixture: an addInitScript seed runs in every document the origin creates, so it re-asserts the seeded library
// at the moment the probe is measuring and the app adopts it. That is why this guard seeds nothing at all and
// builds its existing library through the app's own control - the state under test is the app's, not the harness's.
//
// No guard in the suite covered "a library that already had content survives a reload", which is how three lanes
// spent an hour on a question one run of this file answers.
// GUARD-BUDGET: 180 s - four cases, each its own browser and its own https origin; three of them repair or fail to.
// Round 13756 (worker 14): the readiness row stops naming a file the repair has just put back.
//
// Measured before this round: drop a bundle, press Check offline readiness - the row names it - then press the row's own
// repair chip with the site healed. The bundle comes back to the cache and the row still says "The saved page asks for a
// file this device does not have: /app-5.js." The page already hears the worker say the copy was updated (that is how the
// age line has refreshed since 13240) and the row ignored it.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundles = (indexHtml.match(/app-\d+\.[0-9a-f]{6,}\.js/g) || []).filter((v, i, a) => a.indexOf(v) === i).map((n) => '/' + n);

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13756-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const state = { refused: new Set() };
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (state.refused.has(p)) { res.statusCode = 404; res.end(); return; }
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow', viewport: { width: 390, height: 780 } });
  const open = async () => {
    const page = await ctx.newPage();
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const a = document.querySelector('a.feat[href="#help"]'); if (a) a.click(); });
    await page.waitForTimeout(600);
    return page;
  };
  try {
    await fn({ origin, ctx, open, state });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}



let SEED = null;

const add = async (a, url) => {
  await a.evaluate((u) => { const i = document.getElementById('linkInput'); i.value = u; document.getElementById('queueBtn').click(); }, url);
  await a.waitForTimeout(3500);
};
const rows = (a) => a.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).map((li) => (li.textContent || '').trim().slice(0, 40)));
const store = (a) => a.evaluate(() => {
  let l = null; try { l = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
  return { ids: (l && l.queue || []).map((x) => x.id), hist: (l && l.hist || []).length, marker: localStorage.getItem('probe-marker'), raw: String(localStorage.getItem('vp-library.v1') || '').length };
});
const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0';

(async () => {
  // Case 1: a library that already has content keeps what is added to it across a reload.
  await withOrigin(async ({ open }) => {
    const a = await open();
    try { await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 8000 }); } catch (e) {}
    await add(a, A);
    const one = await store(a);
    assert.ok(one.ids.indexOf(A) >= 0, 'the first row should be in the store before the second add, got ' + JSON.stringify(one));
    await add(a, B);
    await a.evaluate(() => localStorage.setItem('probe-marker', 'x'));
    const before = await store(a);
    assert.ok(before.ids.indexOf(A) >= 0 && before.ids.indexOf(B) >= 0, 'both rows should be in the store before the reload, got ' + JSON.stringify(before));
    await a.reload({ waitUntil: 'load' });
    try { await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 10000 }); } catch (e) {}
    await a.waitForTimeout(2500);
    const after = await store(a);
    const list = await rows(a);
    assert.equal(after.marker, 'x', 'the marker must survive the reload - storage itself was preserved');
    assert.ok(after.ids.indexOf(A) >= 0 && after.ids.indexOf(B) >= 0,
      'a library that already had a row must keep the row added to it: store after the reload was ' + JSON.stringify(after));
    assert.equal(list.length, 2, 'both rows must still be listed after the reload, got ' + JSON.stringify(list));
    console.log('PASS a library that already had content keeps what was added to it across a reload');
  });

  // Case 2: the other direction - clearing the queue must survive a reload too.
  await withOrigin(async ({ open }) => {
    const a = await open();
    try { await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 8000 }); } catch (e) {}
    await add(a, A);
    const one = await store(a);
    assert.ok(one.ids.indexOf(A) >= 0, 'the row should be in the store before the clear, got ' + JSON.stringify(one));
    await a.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); });
    await a.waitForTimeout(1200);
    const cleared = await store(a);
    assert.equal(cleared.ids.length, 0, 'clearing the queue must empty it, got ' + JSON.stringify(cleared));
    await a.evaluate(() => localStorage.setItem('probe-marker', 'x'));
    await a.reload({ waitUntil: 'load' });
    try { await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 10000 }); } catch (e) {}
    await a.waitForTimeout(2500);
    const after = await store(a);
    assert.equal(after.marker, 'x', 'the marker must survive the reload - storage itself was preserved');
    assert.equal(after.ids.length, 0, 'a cleared queue must stay cleared across a reload, got ' + JSON.stringify(after));
    console.log('PASS a cleared queue stays cleared across a reload');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
