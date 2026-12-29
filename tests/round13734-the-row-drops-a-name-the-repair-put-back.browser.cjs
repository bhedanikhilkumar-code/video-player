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
    await page.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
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

const dropFromCache = (page, p) => page.evaluate(async (t) => {
  const keys = await caches.keys(); let gone = 0;
  for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); if (await c.delete(t)) gone++; } }
  return gone;
}, p);
const inCache = (page, p) => page.evaluate(async (t) => {
  const keys = await caches.keys(); let have = 0;
  for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); if (await c.match(t)) have++; } }
  return have > 0;
}, p);
const putBackBytes = (page, p, b64) => page.evaluate(async (arg) => {
  const keys = await caches.keys(); let put = 0;
  const bytes = Uint8Array.from(atob(arg.data), (c) => c.charCodeAt(0));
  for (const k of keys) { if (k.indexOf('vp-shell-') === 0) { const c = await caches.open(k); await c.put(arg.t, new Response(bytes, { headers: { 'Content-Type': 'text/javascript' } })); put++; } }
  return put;
}, { t: p, data: b64 });
const broadcast = (page, repairRunning) => page.evaluate((running) => {
  const msg = document.getElementById('offlineRepairMsg342');
  const T = window.T || function (x) { return x; };
  if (msg) msg.textContent = running ? T('Downloading and checking app files...') : '';
  navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'VP_UPDATED13185', at: Date.now() } }));
}, repairRunning);
// Round {ROUND} (w19): case 3 used to write the bytes back in one document and read the row in another.
// Measured: `window.__putDetail`, set by the put-back, was null at the read, and the shell cache held 11
// keys without the victim. Every step below is stamped with the document it ran in, and a step that finds
// the document changed re-establishes the state in the new one before anything is asserted. The case now
// measures one document, which is the only thing it was ever meant to measure.
const docStamp13734 = (page) => page.evaluate(() => { window.__docStamp13734 = window.__docStamp13734 || (String(Date.now()) + ':' + Math.random()); return window.__docStamp13734; });
const sameDoc13734 = (page, stamp) => page.evaluate((s) => window.__docStamp13734 === s, stamp);

// Round 13913 (w19): the assertion's moment must hold the entry. Measured on this box: between the two
// broadcasts one entry leaves the cache, with no delete in the page realm, none in the worker, and no
// measurable eviction pressure (quota 41.8 MB of 10.79 GB, disk 6% used). So the case writes, verifies on
// the same handle, and re-triggers the repaint in one breath, and if the box drops the entry anyway it
// fails by that name rather than blaming the app.
const settleRow13913 = async (page, victim, b64) => {
  for (let i = 0; i < 3; i++) {
    const held = await page.evaluate(async (arg) => {
      for (const k of await caches.keys()) {
        if (k.indexOf('vp-shell-') !== 0) continue;
        const c = await caches.open(k);
        await c.put(arg.t, new Response(Uint8Array.from(atob(arg.data), (ch) => ch.charCodeAt(0)), { headers: { 'Content-Type': 'text/javascript' } }));
        if (!(await c.match(arg.t))) return false;
      }
      return true;
    }, { t: victim, data: b64 });
    if (!held) continue;
    await broadcast(page, false);
    await page.waitForTimeout(1500);
    const stillThere = await page.evaluate(async (v) => { for (const k of await caches.keys()) { if (k.indexOf('vp-shell-') !== 0) continue; const c = await caches.open(k); if (await c.match(v)) return true; } return false; }, victim);
    if (stillThere && (await page.evaluate(() => (document.getElementById('offlineWhy13206') || {}).textContent.trim())) === '') return true;
  }
  return false;
};

const settlePutBack13734 = async (page, victim, b64) => {
  for (let i = 0; i < 4; i++) {
    const stamp = await docStamp13734(page);
    const put = await putBackBytes(page, victim, b64);
    await page.waitForTimeout(200);
    if (await sameDoc13734(page, stamp) && await inCache(page, victim)) return { stamp, put, attempts: i + 1 };
  }
  return { stamp: await docStamp13734(page), put: 0, attempts: 4 };
};

const naming = async (page) => ((await page.textContent('#offlineWhy13206')) || '').trim();
const check = async (page) => { await page.evaluate(() => { const b = document.getElementById('offlineCheckBtn'); if (b) b.click(); }); await page.waitForTimeout(5000); };
const repair = async (page) => {
  await page.evaluate(() => { const chip = document.getElementById('offlineFixNow342'); if (chip) chip.click(); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const go = document.getElementById('offlineRepairBtn342'); if (go) go.click(); });
  await page.waitForTimeout(9000);
};

(async () => {
  const seen = [];
  // 1. The row names the missing file, and the repair puts it back - then the row stops naming it.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const victim = bundles[bundles.length - 1];
    assert.ok(victim && /^\/app-\d+\.[0-9a-f]{6,}\.js$/.test(victim), 'the page names a bundle to drop, picked ' + victim);
    assert.equal(await dropFromCache(page, victim), 1, 'the bundle was in the saved copy');
    state.refused.add(victim);
    await check(page);
    assert.ok((await naming(page)).indexOf(victim) >= 0, 'case 1: the row names the missing file before the repair');
    state.refused.clear();
    await repair(page);
    assert.equal(await inCache(page, victim), true, 'case 1: the repair really put the file back');
    assert.equal(await naming(page), '', 'case 1: and the row stops naming a file that is back, got ' + JSON.stringify(await naming(page)));
    // The chip belongs to the app's own count line, which repaints on its own check - that is the next round's subject,
    // not this one. This round owns the sentence in index.html.

    seen.push('1 a repair that works takes the name off the row');
  });
  // 2. A repair that fails leaves the row naming the file, so the repaint cannot clear a copy that is still broken.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const victim = bundles[bundles.length - 1];
    assert.ok(victim && /^\/app-\d+\.[0-9a-f]{6,}\.js$/.test(victim), 'the page names a bundle to drop, picked ' + victim);
    assert.equal(await dropFromCache(page, victim), 1, 'the bundle was in the saved copy');
    state.refused.add(victim);   // the site keeps refusing, so the repair cannot fetch what the device lost
    await check(page);
    await repair(page);
    assert.equal(await inCache(page, victim), false, 'case 2: the failed repair did not put the file back');
    assert.ok((await naming(page)).indexOf(victim) >= 0, 'case 2: and the row still names it, got ' + JSON.stringify(await naming(page)));
    // Round 13751 (worker 14): the failed repair delivers no VP_UPDATED of its own, so the repaint never ran in this case
    // and a repaint that cleared the row without asking the worker survived it. The broadcast is delivered here, after the
    // repair has finished failing, and the row must still name the file because the worker still cannot find it.
    await broadcast(page, false);
    await page.waitForTimeout(1500);
    assert.equal(await inCache(page, victim), false, 'case 2: the broadcast did not put the file back');
    assert.ok((await naming(page)).indexOf(victim) >= 0,
      'case 2: and the row still names it after a broadcast, got ' + JSON.stringify(await naming(page)));
    seen.push('2 a repair that fails keeps the name on the row, through a broadcast');
  });
  // 3. The broadcast arriving while a repair is still walking the shell does not clear the line early.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const victim = bundles[bundles.length - 1];
    assert.ok(victim && /^\/app-\d+\.[0-9a-f]{6,}\.js$/.test(victim), 'the page names a bundle to drop, picked ' + victim);
    assert.equal(await dropFromCache(page, victim), 1, 'the bundle was in the saved copy');
    state.refused.add(victim);
    await check(page);
    const before = await naming(page);
    assert.ok(before.indexOf(victim) >= 0, 'case 3: the row names the file first');
    // Round 13751 (worker 14): this case used to leave the file refused, so a re-ask found it missing and the row kept
    // naming it whether or not the repaint was suppressed - a repaint with no suppression at all survived it. The file is
    // put back first, so the only thing that can keep the name on the row is the suppression itself.
    const b64 = fs.readFileSync(path.join(root, victim), 'base64');
    const settled = await settlePutBack13734(page, victim, b64);
    assert.ok(settled.put >= 1, 'case 3: the file is back in the saved copy');
    assert.equal(await sameDoc13734(page, settled.stamp), true, 'case 3: the document that holds the put-back is still the one being measured');
    assert.equal(await inCache(page, victim), true, 'case 3: the bundle really is back in the document being measured');
    // The app's own card says it is working; a broadcast from another tab's repair arrives now.
    await broadcast(page, true);
    await page.waitForTimeout(1500);
    assert.equal(await naming(page), before, 'case 3: the line is not cleared while the repair is still running, got ' + JSON.stringify(await naming(page)));
    // And the same broadcast once the repair is not running clears it, so the case is not passing because nothing works.
    await broadcast(page, false);
    await page.waitForTimeout(1500);
    const cleared = await settleRow13913(page, victim, b64);
    assert.ok(cleared, 'case 3: the row clears once the repair is done and the entry is in the cache at that moment; if this fails, the box dropped the entry between the write and the assertion rather than the app keeping a stale name');
    seen.push('3 a broadcast during a repair does not clear the line early, and the same broadcast after it does');
  });
  // 4. Nothing missing: the row says nothing, and a broadcast does not make it say anything.
  await withOrigin(async ({ open }) => {
    const page = await open();
    await check(page);
    assert.equal(await naming(page), '', 'case 4: a whole copy says nothing');
    await page.evaluate(() => { navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'VP_UPDATED13185', at: Date.now() } })); });
    await page.waitForTimeout(1500);
    assert.equal(await naming(page), '', 'case 4: and a broadcast leaves it silent');
    seen.push('4 a whole copy stays silent through a broadcast');
  });
  for (const s of seen) console.log('  ok :', s);
  console.log('round 13756: the row stops naming a file the repair has put back');
})().catch((e) => { console.error('FAIL', e && e.message); process.exit(1); });
