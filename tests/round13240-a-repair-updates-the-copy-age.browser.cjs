// GUARD-BUDGET: 150 s - five cases, each its own browser and its own https origin, and two of them run a full repair
// (every app file fetched and validated) before they read the line. Measured while writing it: about 20 s a case.
// Round 13240 (worker 14): a repair makes the copy new, and the age line has to say so.
//
// Round 13185 taught the app to say how old the offline copy on this device is. It recorded the moment in the one place the
// worker caches the document during an update - so a person who had just pressed "Repair offline app" and watched it
// replace the page was still told the copy was three days old, because the repair writes the document on a path of its own.
// That is the worse kind of wrong: not a blank, a confident stale answer, on the one screen a person opens after fixing
// something. The worker now records the moment a repair takes a copy, and tells the open pages.
//
// What this guard pins, in order: a repair turns a three-hour-old record into "just now"; a reload still says it, because
// the record is in the cache and not only in a message; a repair that could not fetch anything leaves the old age alone,
// because claiming a fresh copy is worse than saying nothing; the line speaks the app's own Hindi; and the record the
// worker answers with is the repair's moment, not the install's.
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
const RECORD = '/__took13185';

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13240-'));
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow' });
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
  await page.waitForTimeout(1200);
  return { page, errors };
};

// The copy this device took three hours ago: the worker's record and the page's own copy of it, which is what the worker
// would have left behind then. Every case starts from a device that is confidently out of date.
const seedOld = (page, at) => page.evaluate(async ({ record, key, when }) => {
  const keys = await caches.keys();
  for (const k of keys) {
    if (k.indexOf('vp-shell-') === 0) {
      const c = await caches.open(k);
      await c.put(record, new Response(String(when), { headers: { 'content-type': 'text/plain' } }));
    }
  }
  try { localStorage.setItem(key, String(when)); } catch (e) {}
}, { record: RECORD, key: KEY, when: at });

// The real control: the app's own "Repair offline app" button, in the card app-1 builds. It is inside a closed Help
// section, so the press is dispatched rather than clicked at a point on screen.
const pressRepair = (page) => page.evaluate(() => {
  const b = document.getElementById('offlineRepairBtn342');
  if (!b) return false;
  b.click();
  return true;
});

// Language-independent: the card disables both chips while a run is going and paints the result when it ends, so an
// enabled chip with a sentence on screen is a settled run in any language. The English cases assert the English words on
// top of this; the Hindi case must not, because the app has translated them.
const repairSettled = (page) => page.waitForFunction(() => {
  const m = document.getElementById('offlineRepairMsg342');
  const b = document.getElementById('offlineRepairBtn342');
  const t = m ? String(m.textContent || '').trim() : '';
  if (!t) return false;
  if (b && b.disabled) return false;
  return true;
}, null, { timeout: 45000 });

const repairText = (page) => page.evaluate(() => {
  const m = document.getElementById('offlineRepairMsg342');
  return m ? String(m.textContent || '').trim() : null;
});

const recordOf = (page) => page.evaluate(() => new Promise((resolve) => {
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw) return resolve(0);
  const ch = new MessageChannel();
  ch.port1.onmessage = (e) => resolve((e.data && e.data.at) || 0);
  try { sw.postMessage({ type: 'VP_TOOK13185' }, [ch.port2]); } catch (e) { return resolve(-1); }
  setTimeout(() => resolve(-1), 8000);
}));

(async () => {
  // ---- 1. a repair turns a three-hour-old record into "just now" -----------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page, errors } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const old = Date.now() - 3 * 3600 * 1000;
    await seedOld(page, old);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1800);
    assert.equal(await lineOf(page), 'Offline copy updated 3 h ago', 'the case starts where the bug was: a copy three hours old');
    const pressed = await pressRepair(page);
    assert.ok(pressed, 'the app has the repair control this case drives: #offlineRepairBtn342');
    await repairSettled(page);
    const said = await repairText(page);
    assert.ok(/Offline repair finished/.test(String(said)), 'the repair finished rather than failing: ' + JSON.stringify(said));
    await page.waitForTimeout(1200);
    const line = await lineOf(page);
    assert.equal(line, 'Offline copy updated just now', 'after a repair the age line says the copy is new - it used to keep showing the age of the copy the repair replaced: ' + JSON.stringify(line));
    const stored = await page.evaluate((k) => localStorage.getItem(k), KEY);
    assert.ok(Number(stored) > old + 60000, 'and the page kept the repair moment, not the old one: ' + JSON.stringify(stored));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('1 repaired : ' + JSON.stringify(line));
    await page.close();
  });

  // ---- 2. a reload still says it: the record is in the cache, not only in a message -----------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await seedOld(page, Date.now() - 3 * 3600 * 1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.ok(await pressRepair(page), 'the repair control is there');
    await repairSettled(page);
    await page.waitForTimeout(1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    const line = await lineOf(page);
    assert.equal(line, 'Offline copy updated just now', 'the repair moment survived the reload, so the worker wrote it and did not only broadcast it: ' + JSON.stringify(line));
    console.log('2 reload   : ' + JSON.stringify(line));
    await page.close();
  });

  // ---- 3. a repair that fetched nothing leaves the old age alone ------------------------------------------------------
  await withOrigin(async ({ origin, ctx, kill }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const old = Date.now() - 3 * 3600 * 1000;
    await seedOld(page, old);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.equal(await lineOf(page), 'Offline copy updated 3 h ago', 'the case starts from a copy three hours old');
    kill();
    assert.ok(await pressRepair(page), 'the repair control is there');
    await repairSettled(page);
    const said = await repairText(page);
    assert.ok(/Could not download a valid app copy/.test(String(said)), 'the repair said it could not fetch a copy: ' + JSON.stringify(said));
    await page.waitForTimeout(1200);
    const line = await lineOf(page);
    assert.equal(line, 'Offline copy updated 3 h ago', 'a repair that fetched nothing must not claim a fresh copy - the old age is the true one: ' + JSON.stringify(line));
    console.log('3 failed   : ' + JSON.stringify(line));
    await page.close();
  });

  // ---- 4. the line speaks the app's own Hindi after a repair ----------------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'hi');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await seedOld(page, Date.now() - 3 * 3600 * 1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.T && window.T('Offline copy updated {when}') !== 'Offline copy updated {when}', null, { timeout: 20000 }).catch((e) => { throw new Error('round13240-a-repair-updates-the-copy-age: the page never had the reader\'s-language wording for "Offline copy updated {when}" within its timeout - the state this guard measures below is that wording, so a timeout here is the finding, not a slow box: ' + e.message); });
    await page.waitForTimeout(800);
    assert.ok(/3 \u0918\u0902\u091f\u0947 \u092a\u0939\u0932\u0947/.test(String(await lineOf(page))), 'the case starts in Hindi with a copy three hours old');
    assert.ok(await pressRepair(page), 'the repair control is there');
    await repairSettled(page);
    await page.waitForTimeout(1200);
    const line = String(await lineOf(page));
    assert.ok(line.indexOf('\u0911\u095e\u0932\u093e\u0907\u0928 \u0915\u0949\u092a\u0940') >= 0, 'after a repair the Hindi line still uses the app\u2019s word for an offline copy: ' + JSON.stringify(line));
    assert.ok(!/3 \u0918\u0902\u091f\u0947 \u092a\u0939\u0932\u0947/.test(line), 'and it no longer says three hours ago: ' + JSON.stringify(line));
    console.log('4 hindi    : ' + line);
    await page.close();
  });

  // ---- 5. the record the worker answers with is the repair's moment, not the install's --------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const old = Date.now() - 3 * 3600 * 1000;
    await seedOld(page, old);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.ok(await pressRepair(page), 'the repair control is there');
    await repairSettled(page);
    await page.waitForTimeout(800);
    const at = await recordOf(page);
    assert.ok(at > old + 60000, 'the worker answers with a moment later than the copy the repair replaced: ' + String(at) + ' vs ' + String(old));
    assert.ok(Math.abs(Date.now() - at) < 180000, 'and it is the repair this page just ran, not a made-up number: ' + String(Date.now() - at) + ' ms old');
    console.log('5 record   : ' + new Date(at).toISOString() + ' (' + Math.round((Date.now() - at) / 1000) + ' s ago)');
    await page.close();
  });

  console.log('round 13240: a repair updates the copy age');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
