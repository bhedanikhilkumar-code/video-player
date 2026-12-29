// Run with: node tests/round-pending-the-repair-control-is-where-the-sentence-names-it.browser.cjs
//
// Worker 14, round 12986. Measured before this round with the probe kept outside the tree, /downloads/probe-repair-reach.cjs: on a
// 390x780 phone the readiness answer reads "Offline copy incomplete: 10 of 11 app files saved - use Repair offline app." and the control
// it names sits 2541 px below the sentence, inside a <details> that is closed - three screens away, and not visible until the person
// finds the card and opens it. The sentence tells a person what to do and puts the control out of reach.
//
// The repair: the answer offers the control it names, in the same row, carrying the app's own words for that control. Pressing it opens
// the repair card, scrolls it into view and starts the repair where the file list fills in. It is offered only for an incomplete copy:
// a ready copy gets no repair, and that is held here as well as the broken case, so the repair cannot be turned into an offer.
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
  const fix = document.getElementById('offlineFixNow342');
  const card = document.getElementById('offlineRepair342');
  const cardBtn = document.getElementById('offlineRepairBtn342');
  const mb = msg ? msg.getBoundingClientRect() : null;
  const fb = fix ? fix.getBoundingClientRect() : null;
  return {
    text: msg ? (msg.textContent || '').trim() : null,
    fix: fix ? {
      text: (fix.textContent || '').trim(),
      shown: !fix.hidden && fb.width > 0 && fb.height > 0,
      dy: (mb && fb.width > 0) ? Math.round(fb.top - mb.top) : null,
    } : null,
    cardBtn: cardBtn ? (cardBtn.textContent || '').trim() : null,
    cardOpen: card ? card.open : null,
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-reach-round-'));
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
  const press = () => page.evaluate(() => document.getElementById('offlineCheckBtn').click());
  const answered = () => page.waitForFunction(() => { const t = (document.getElementById('offlineCheckMsg') || {}).textContent || ''; return t.trim().length > 0 && !/^Checking\.\.\.$/.test(t.trim()); }, null, { timeout: 20000 });
  const drop = (p) => page.evaluate(async (b) => {
    const path = b.replace(/^\//, '');
    for (const k of await caches.keys()) {
      const c = await caches.open(k);
      const hit = (await c.keys()).filter(r => new URL(r.url).pathname === '/' + path)[0];
      if (hit) return { cache: k, path: '/' + path, ok: await c.delete(hit) };
    }
    return { cache: null, path: '/' + path, ok: false };
  }, p);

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

    // 1. The honest half: a ready copy is told so, and gets no repair offered beside it.
    await press();
    await answered();
    await page.waitForTimeout(200);
    const healthy = await page.evaluate(read);
    assert.ok(/^Offline copy ready: \d+\/\d+ app files saved\./.test(healthy.text), 'a healthy page must say the copy is ready: ' + healthy.text);
    assert.equal(healthy.fix.shown, false, 'a ready copy must not be offered a repair: ' + JSON.stringify(healthy.fix));

    // 2. The bundle this page runs is gone: the answer names the control, and the control is where the answer is.
    const dropped = await drop(running);
    assert.equal(dropped.ok, true, 'the instrument must actually remove the running bundle: ' + JSON.stringify(dropped));
    await press();
    await answered();
    await page.evaluate(() => document.getElementById('offlineCheckMsg').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
    const broken = await page.evaluate(read);
    // Round 16257 (w14): round 14963 (w19) gave this line a second sentence - "Missing from the copy: <name>." - so the
    // count sentence no longer ends the element's text and this anchored assertion read as red on main. The count
    // sentence and the control it names are still required; the appended sentence is required too, and it has to name
    // the bundle this case dropped, so 14963's work is pinned rather than the check loosened.
    const brokenCount = /^Offline copy incomplete: \d+ of \d+ app files saved - use Repair offline app\./.exec(broken.text);
    assert.ok(brokenCount, 'a missing bundle must read as an incomplete copy: ' + broken.text);
    const brokenTail = broken.text.slice(brokenCount ? brokenCount[0].length : 0).trim();
    assert.ok(new RegExp('^Missing from the copy: ' + running.split('/').pop().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.$').test(brokenTail),
      'and the sentence it adds must name the file the copy is missing: ' + JSON.stringify({ text: broken.text, tail: brokenTail, running: running }));
    assert.ok(broken.fix && broken.fix.shown, 'the control the sentence names must be offered beside it: ' + JSON.stringify(broken.fix));
    assert.equal(broken.fix.text, broken.cardBtn, 'and it must carry the app\'s own words for that control: ' + JSON.stringify([broken.fix.text, broken.cardBtn]));
    assert.ok(Math.abs(broken.fix.dy) <= 80, 'the control must sit with the sentence it belongs to, not screens away: ' + broken.fix.dy + ' px');
    assert.equal(broken.cardOpen, false, 'the card it starts must still be closed before it is pressed: ' + broken.cardOpen);
    await page.locator('#offlineCheckBtn').locator('xpath=..').screenshot({ path: '/downloads/reach-beside-run.png' });

    // 3. Pressing it opens the card, shows it, and starts the repair where the file list is.
    await page.evaluate(() => document.getElementById('offlineFixNow342').click());
    await page.waitForTimeout(700);
    const opened = await page.evaluate(() => {
      const card = document.getElementById('offlineRepair342');
      return { open: card.open };
    });
    assert.equal(opened.open, true, 'pressing the offered control must open the repair card: ' + JSON.stringify(opened));
    await page.waitForFunction(() => { const t = (document.getElementById('offlineRepairMsg342') || {}).textContent || ''; return /Offline repair finished/.test(t) || /Could not/.test(t); }, null, { timeout: 60000 });
    const done = await page.evaluate(() => (document.getElementById('offlineRepairMsg342').textContent || '').trim());
    assert.ok(/Offline repair finished/.test(done) && /11\/11 app files saved/.test(done), 'the repair the control started must finish with every file saved: ' + done);

    // 4. And the answer follows: ready again, with the offer gone.
    await press();
    await answered();
    await page.waitForTimeout(200);
    const after = await page.evaluate(read);
    assert.ok(/^Offline copy ready: \d+\/\d+ app files saved\./.test(after.text), 'after the repair the copy must be ready again: ' + after.text);
    assert.equal(after.fix.shown, false, 'and the repair must no longer be offered: ' + JSON.stringify(after.fix));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));

    console.log('healthy ready, no offer | dropped ' + dropped.path + ' | answer "' + broken.text.slice(0, 46) + '" | offer "' + broken.fix.text + '" dy ' + broken.fix.dy + ' px inView ' + broken.fix.inView + ' | card open ' + opened.open + ' inView ' + opened.inView + ' | repair "' + done.slice(0, 44) + '" | after ready, no offer');
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
