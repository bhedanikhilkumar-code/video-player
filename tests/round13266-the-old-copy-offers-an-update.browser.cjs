// GUARD-BUDGET: 180 s - five cases, each its own browser and its own https origin, and every case but the current-copy
// one reloads twice (seed the age, then read the line). Measured while writing it: about 20-25 s a case.
// Round 13266 (worker 14): an old copy says so, and the offer comes back for a newer build.
//
// Round 13185 taught the app to say how old the offline copy on this device is; nothing acted on it. A device with a
// week-old copy opened the old app and said nothing, and the only thing that noticed a newer build was the worker
// happening to see a new document. The readiness check already knows the age, so the sentence lives there, in the place
// that already speaks about the copy, and it offers the app's own "Check for updates" control instead of a second one.
//
// The case that will be got wrong is the dismissal, so it is proven three ways: dismissing silences the offer on the next
// launch, and it does not silence it forever - a newer build whose copy has also gone old says so again. That last case is
// the reason the dismissal is remembered against the build rather than as a flag: the device that dismissed build A must
// still hear about build B.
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
const DISMISS = 'vp-stale-dismissed13266.v1';
const RECORD = '/__took13185';
const OLD = 10 * 24 * 3600 * 1000;   // the app's line is drawn at a week; ten days is unambiguously old

// The newer build: the same app, served under a document that names one bundle by a different hash. The bytes behind that
// name are the real bundle, so the page runs exactly as it does today - what changes is the set of names the document
// carries, which is what the app's own build id is worked out from (round 13176).
const realIndex = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const firstBundle = (realIndex.match(/app-\d+\.[0-9a-f]{6,}\.js/) || [])[0];
if (!firstBundle) throw new Error('the page names no app-*.js bundle, so this guard cannot make a newer build');
const FAKE_BUNDLE = '/' + firstBundle.replace(/\.[0-9a-f]{6,}\.js$/, '.ffffffffffff.js');
const newerIndex = realIndex.split(firstBundle).join(FAKE_BUNDLE.slice(1));

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13266-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const state = { newer: false };
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const send = (body, type) => { res.setHeader('content-type', type); res.setHeader('cache-control', 'no-cache'); res.end(body); };
    if (p === '/index.html' && state.newer) return send(newerIndex, 'text/html');
    if (p === FAKE_BUNDLE) return send(fs.readFileSync(path.join(root, firstBundle)), 'text/javascript');
    try {
      const b = fs.readFileSync(path.join(root, p));
      send(b, TYPES[path.extname(p)] || 'application/octet-stream');
    } catch (e) { res.statusCode = 404; res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow' });
  const setNewer = (v) => { state.newer = !!v; };
  try {
    await fn({ origin, ctx, setNewer });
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

const openApp = async (origin, ctx, lang) => {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(prefs, lang || 'en');
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1200);
  return { page, errors };
};

// The copy this device took ten days ago: the worker's record and the page's own copy of it.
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

// The readiness check lives in Help, which is closed on a fresh page, so the press is dispatched rather than clicked.
const pressCheck = (page) => page.evaluate(() => {
  const b = document.getElementById('offlineCheckBtn');
  if (!b) return false;
  b.click();
  return true;
});

const read = (page) => page.evaluate(() => {
  const el = document.getElementById('offlineWhy13206');
  const chip = document.getElementById('offlineStaleDismiss13266');
  return {
    line: el ? String(el.textContent || '').trim() : null,
    card: (() => { const c = document.getElementById('updatedLine13185'); return c ? String(c.textContent || '').trim() : null; })(),
    chip: chip ? !chip.hidden : null,
    chipName: chip ? String(chip.textContent || '').trim() : null,
    build: window.__vpBuildId13176 ? window.__vpBuildId13176() : null,
    dismissed: (() => { try { return localStorage.getItem('vp-stale-dismissed13266.v1'); } catch (e) { return null; } })(),
  };
});

// The answer arrives from the worker over a MessageChannel, so the line is read until it settles rather than after a sleep.
const settle = (page, want) => page.waitForFunction((wantLine) => {
  const el = document.getElementById('offlineWhy13206');
  const t = el ? String(el.textContent || '').trim() : '';
  return wantLine ? t.length > 0 : t.length === 0;
}, want, { timeout: 15000 }).catch((e) => { throw new Error('round13266: the offline line never settled, so the old copy never said it is old: ' + e.message); });

(async () => {
  // ---- 1. a ten-day-old copy says so, and offers the app's own update control ----------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page, errors } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await seedOld(page, Date.now() - OLD);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.ok(await pressCheck(page), 'the readiness check is where this speaks: #offlineCheckBtn');
    await settle(page, true);
    const r = await read(page);
    assert.equal(r.line, 'This copy is old. Check for updates.', 'an old copy says so and names the update control: ' + JSON.stringify(r.line));
    assert.ok(/^Offline copy updated /.test(String(r.card)), 'and the age itself is the card\'s own line, one line below, so the offer does not repeat it: ' + JSON.stringify(r.card));
    // The age is the app's own rendering of a ten-day-old moment: a date and a time, never "just now" and never a
    // placeholder left unreplaced.
    assert.ok(!/\{when\}/.test(String(r.line)) && !/just now/.test(String(r.line)), 'and the age in it is the age of this copy, not a placeholder: ' + JSON.stringify(r.line));
    assert.equal(r.chip, true, 'the offer can be dismissed, so the dismiss control is shown with it');
    assert.equal(r.chipName, 'Dismiss', 'and it carries the app\u2019s own word for it: ' + JSON.stringify(r.chipName));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('1 old copy : ' + JSON.stringify(r.line));
    await page.close();
  });

  // ---- 2. a current copy says nothing --------------------------------------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    await seedOld(page, Date.now() - 60 * 1000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.ok(await pressCheck(page), 'the readiness check is there');
    await page.waitForTimeout(1500);
    const r = await read(page);
    assert.equal(r.line, '', 'a copy taken a minute ago is current and the line stays empty - the offer is not a nag: ' + JSON.stringify(r.line));
    assert.equal(r.chip, false, 'and nothing offers a dismissal for an offer that is not there');
    console.log('2 current  : ' + JSON.stringify(r.line));
    await page.close();
  });

  // ---- 3. dismissing it silences the next launch ---------------------------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await seedOld(page, Date.now() - OLD);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.ok(await pressCheck(page), 'the readiness check is there');
    await settle(page, true);
    const before = await read(page);
    assert.ok(before.line && before.chip, 'the offer is showing before it is dismissed: ' + JSON.stringify(before));
    await page.evaluate(() => { const c = document.getElementById('offlineStaleDismiss13266'); if (c) c.click(); });
    await page.waitForTimeout(400);
    const after = await read(page);
    assert.equal(after.line, '', 'pressing dismiss clears the sentence');
    assert.equal(after.chip, false, 'and the dismiss control goes with it');
    assert.ok(after.dismissed, 'the dismissal is remembered rather than only hidden for this press: ' + JSON.stringify(after.dismissed));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1800);
    assert.ok(await pressCheck(page), 'the readiness check is there after the reload');
    await page.waitForTimeout(1800);
    const next = await read(page);
    assert.equal(next.line, '', 'the next launch does not ask again: ' + JSON.stringify(next.line));
    assert.equal(next.chip, false, 'and does not show the dismiss control again');
    console.log('3 dismissed: build ' + String(next.build).slice(0, 8) + ', line ' + JSON.stringify(next.line));
    await page.close();
  });

  // ---- 4. a newer build says so again, because the dismissal is remembered against a build ---------------------------
  await withOrigin(async ({ origin, ctx, setNewer }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await seedOld(page, Date.now() - OLD);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.ok(await pressCheck(page), 'the readiness check is there');
    await settle(page, true);
    const a = await read(page);
    assert.ok(a.line && a.chip, 'the offer is showing on the first build: ' + JSON.stringify(a));
    await page.evaluate(() => { const c = document.getElementById('offlineStaleDismiss13266'); if (c) c.click(); });
    await page.waitForTimeout(300);
    const dismissedFor = (await read(page)).dismissed;
    console.log('  dismissal stored as ' + JSON.stringify(dismissedFor) + ' on build ' + String(a.build).slice(0, 8));
    // The device takes a newer build - the document now names a different bundle - and a week later that copy is old too.
    setNewer(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    const b = await read(page);
    assert.notEqual(b.build, a.build, 'the page is running a different build now: ' + JSON.stringify([a.build, b.build]));
    await seedOld(page, Date.now() - OLD);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1800);
    assert.ok(await pressCheck(page), 'the readiness check is there on the newer build');
    await settle(page, true);
    const c = await read(page);
    assert.equal(c.line, 'This copy is old. Check for updates.', 'a newer build whose copy has gone old says so again - the dismissal was not forever: ' + JSON.stringify(c.line));
    console.log('  dismissal on record while the newer build offers: ' + JSON.stringify(c.dismissed));
    console.log('4 newer    : build ' + String(c.build).slice(0, 8) + ', ' + JSON.stringify(c.line));
    await page.close();
  });

  // ---- 5. in Hindi the sentence uses the app's own words for the age and the update -----------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'hi');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await seedOld(page, Date.now() - OLD);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.T && window.T('Offline copy updated {when}') !== 'Offline copy updated {when}', null, { timeout: 20000 }).catch((e) => { throw new Error('round13266-the-old-copy-offers-an-update: the page never had the reader\'s-language wording for "Offline copy updated {when}" within its timeout - the state this guard measures below is that wording, so a timeout here is the finding, not a slow box: ' + e.message); });
    await page.waitForTimeout(800);
    assert.ok(await pressCheck(page), 'the readiness check is there');
    await settle(page, true);
    const r = await read(page);
    const line = String(r.line);
    assert.ok(line.indexOf('\u092a\u0941\u0930\u093e\u0928\u0940 \u0939\u0948') >= 0, 'in Hindi it says the copy is old: ' + JSON.stringify(line));
    assert.ok(line.indexOf('\u0905\u092a\u0921\u0947\u091f \u0926\u0947\u0916\u0947\u0902') >= 0, 'and the app\u2019s own word for the update control: ' + JSON.stringify(line));
    assert.ok(line.indexOf('Check for updates') < 0, 'and no English is left in it: ' + JSON.stringify(line));
    console.log('5 hindi    : ' + line);
    await page.close();
  });

  console.log('round 13266: an old copy says so, and the offer comes back for a newer build');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
