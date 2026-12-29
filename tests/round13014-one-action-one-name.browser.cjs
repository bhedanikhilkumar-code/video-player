// Run with: node tests/round-pending-one-action-one-name.browser.cjs
//
// Worker 14, round 13014. Measured before this round with the probe kept outside the tree, /downloads/probe-two-checks.cjs, at
// 390x780: the Help row's "Check offline readiness" and the repair card's "Inspect saved app" both call VP_OFFLINE_STATUS342 and both
// answer with the same sentence - two names for one action, 2831 px apart. A person reading "Inspect saved app" cannot know it is the
// check they already used.
//
// The repair: the card's chip carries the app's own word for the check - the same TR_MSG key the Help row uses, so no new phrase and
// no new translation row. The control stays where it is; removing it is the owner's call, not a round's. This test holds the thing
// that matters and not the distance: both controls answer with the same sentence, and both carry the same name for it.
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
  const help = document.getElementById('offlineCheckBtn');
  const card = document.getElementById('offlineInspect342');
  return {
    helpName: help ? (help.textContent || '').trim() : null,
    cardName: card ? (card.textContent || '').trim() : null,
    helpAnswer: (document.getElementById('offlineCheckMsg') || {}).textContent.trim(),
    cardAnswer: (document.getElementById('offlineRepairMsg342') || {}).textContent.trim(),
    offerName: (function () { var o = document.getElementById('offlineFixNow342'); return o && !o.hidden ? (o.textContent || '').trim() : null; })(),
    repairName: (function () { var r = document.getElementById('offlineRepairBtn342'); return r ? (r.textContent || '').trim() : null; })(),
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-name-round-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 780 } });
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
  const helpCheck = () => page.evaluate(() => document.getElementById('offlineCheckBtn').click());
  const cardCheck = () => page.evaluate(() => { document.getElementById('offlineRepair342').open = true; document.getElementById('offlineInspect342').click(); });
  const answered = (id) => page.waitForFunction((el) => { const t = (document.getElementById(el) || {}).textContent || ''; return t.trim().length > 0 && !/^Checking\.\.\.$/.test(t.trim()); }, id, { timeout: 20000 });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(2500);
    await page.click('#helpHeading');
    await page.waitForFunction(() => document.getElementById('help-body').hidden === false, null, { timeout: 10000 });
    await page.waitForTimeout(300);
    const running = await page.evaluate(() => (document.querySelector('script[src*="app-1."]') || {}).getAttribute('src'));

    // 1. One action, one name - on a healthy copy, and the two answers are the same sentence.
    await helpCheck();
    await answered('offlineCheckMsg');
    await cardCheck();
    await answered('offlineRepairMsg342');
    await page.waitForTimeout(200);
    const healthy = await page.evaluate(read);
    assert.ok(healthy.helpName && healthy.helpName.length > 0, 'the Help row must name its check: ' + JSON.stringify(healthy.helpName));
    assert.equal(healthy.cardName, healthy.helpName, 'the card\'s check must carry the same name as the Help row\'s, because it is the same action: ' + JSON.stringify([healthy.cardName, healthy.helpName]));
    assert.equal(healthy.cardAnswer, healthy.helpAnswer, 'and both must answer with the same sentence: ' + JSON.stringify([healthy.cardAnswer.slice(0, 50), healthy.helpAnswer.slice(0, 50)]));
    assert.ok(/^Offline copy ready: \d+\/\d+ app files saved\./.test(healthy.helpAnswer), 'on a healthy copy both must say ready: ' + healthy.helpAnswer);

    // 2. The same, on an incomplete copy: same name, same sentence, and the offer still names the repair.
    const dropped = await page.evaluate(async (b) => {
      const path = b.replace(/^\//, '');
      for (const k of await caches.keys()) {
        const c = await caches.open(k);
        const hit = (await c.keys()).filter(r => new URL(r.url).pathname === '/' + path)[0];
        if (hit) return { cache: k, path: '/' + path, ok: await c.delete(hit) };
      }
      return { cache: null, path: '/' + path, ok: false };
    }, running);
    assert.equal(dropped.ok, true, 'the instrument must actually remove the running bundle: ' + JSON.stringify(dropped));
    await helpCheck();
    await answered('offlineCheckMsg');
    await cardCheck();
    await answered('offlineRepairMsg342');
    await page.waitForTimeout(200);
    const broken = await page.evaluate(read);
    assert.equal(broken.cardName, broken.helpName, 'the name must not drift when the copy is incomplete: ' + JSON.stringify([broken.cardName, broken.helpName]));
    assert.equal(broken.cardAnswer, broken.helpAnswer, 'and neither may the sentence: ' + JSON.stringify([broken.cardAnswer.slice(0, 60), broken.helpAnswer.slice(0, 60)]));
    assert.ok(/^Offline copy incomplete: \d+ of \d+ app files saved - use Repair offline app\.$/.test(broken.helpAnswer), 'an incomplete copy must read as incomplete from both: ' + broken.helpAnswer);
    assert.ok(broken.offerName && broken.offerName === broken.repairName, 'and the offer beside the answer must still name the repair in the app\'s own words: ' + JSON.stringify([broken.offerName, broken.repairName]));
    assert.notEqual(broken.helpName, broken.repairName, 'the check and the repair must not become the same name: ' + JSON.stringify([broken.helpName, broken.repairName]));
    await page.locator('#offlineRepair342').screenshot({ path: '/downloads/one-name-run.png' });
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));

    console.log('healthy "' + healthy.helpName + '" both say "' + healthy.helpAnswer.slice(0, 30) + '" | dropped ' + dropped.path + ' | broken "' + broken.helpName + '" both say "' + broken.helpAnswer.slice(0, 34) + '" | offer "' + broken.offerName + '" | repair "' + broken.repairName + '"');
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
