// GUARD-BUDGET: 180 s - two cases, each its own browser and its own https origin.
// Round 13838 (worker 14): a library that already had content keeps what was added to it across a reload.
//
// Nothing about the app was wrong when this round was opened. The loss it was opened for was the probe's own
// fixture: an addInitScript seed runs in every document the origin creates, so it re-asserts the seeded library
// at the moment the probe is measuring and the app adopts it. That is why this guard seeds nothing at all and
// builds its existing library through the app's own control - the state under test is the app's, not the harness's.
//
// No guard in the suite covered "a library that already had content survives a reload", which is how three lanes
// spent an hour on a question one run of this file answers.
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
    await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 20000 });
    await add(a, A);
    const one = await store(a);
    assert.ok(one.ids.indexOf(A) >= 0, 'the first row should be in the store before the second add, got ' + JSON.stringify(one));
    await add(a, B);
    await a.evaluate(() => localStorage.setItem('probe-marker', 'x'));
    const before = await store(a);
    assert.ok(before.ids.indexOf(A) >= 0 && before.ids.indexOf(B) >= 0, 'both rows should be in the store before the reload, got ' + JSON.stringify(before));
    await a.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 20000 });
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
    await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 20000 });
    await add(a, A);
    const one = await store(a);
    assert.ok(one.ids.indexOf(A) >= 0, 'the row should be in the store before the clear, got ' + JSON.stringify(one));
    // Round 17369 (w29): the store can carry the row before the app's own queue has adopted it, and Clear answers
    // "The queue is already empty." when that queue is empty - so a click made then measures a race, not the clear.
    await a.waitForFunction(() => document.querySelectorAll('#queueList li').length > 0, null, { timeout: 20000 });
    // Round 17460 (w29): the question does not come back in a fixed time - on a loaded box it took 45 s at 2x CPU
    // throttle, and a guard that gives up after 15 s reads the open question as a clear that did nothing. It is asked
    // once and waited for up to 60 s, with one more click if the first landed before the handler was live.
    let asked = false;
    for (let i = 0; i < 2 && !asked; i += 1) {
      await a.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); });
      try { await a.waitForSelector('.vp-ask-card', { timeout: 30000 }); asked = true; } catch (e) { asked = false; }
      if (!asked) { const st = await store(a); if (st.ids.length === 0) break; }
    }
    // Round 17369 (w29): Clear asks before it removes anything - the handler waits on the app's own vpConfirm dialog
    // (#vpAskBg / .vp-ask-card), so a guard that clicks the button and reads the store measures a question nobody
    // answered. The question is answered here, with the answer a person gives: Clear, not Cancel.
    if (asked) {
      const question = await a.evaluate(() => (document.getElementById('vpAskMessage') || {}).textContent || '');
      assert.match(question, /Clear the queue\?/, 'Clear asks what it is about to remove before it removes it: ' + JSON.stringify(question));
      const answered = await a.evaluate(() => {
        const card = document.querySelector('.vp-ask-card');
        const b = card && Array.from(card.querySelectorAll('button')).find((x) => /^clear$/i.test((x.textContent || '').trim()));
        if (!b) return false;
        b.click();
        return true;
      });
      assert.ok(answered, 'the question carries the Clear answer this guard presses');
    }
    await a.waitForTimeout(1200);
    const cleared = await store(a);
    assert.equal(cleared.ids.length, 0, 'clearing the queue must empty it, got ' + JSON.stringify(cleared));
    await a.evaluate(() => localStorage.setItem('probe-marker', 'x'));
    await a.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await a.waitForFunction(() => window.__vpLibBootReady9349 === true, null, { timeout: 20000 });
    await a.waitForTimeout(2500);
    const after = await store(a);
    assert.equal(after.marker, 'x', 'the marker must survive the reload - storage itself was preserved');
    assert.equal(after.ids.length, 0, 'a cleared queue must stay cleared across a reload, got ' + JSON.stringify(after));
    console.log('PASS a cleared queue stays cleared across a reload');
  });
})().then(() => {
  // Round 17369 (w29): the last case is the first one this guard ever reaches, and the https server it opened keeps
  // the event loop alive - a green run sat there instead of exiting, which a landing reads as a guard that never
  // finished. It leaves when its work is done.
  process.exit(0);
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
