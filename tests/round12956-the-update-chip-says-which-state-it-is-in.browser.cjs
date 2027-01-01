// Run with: node tests/round-pending-the-update-chip-says-which-state-it-is-in.browser.cjs
//
// Worker 14, round 12956. Measured before this round with the probe kept outside the tree, /downloads/probe-chip-states.cjs: every
// state this chip can reach rendered as the same 13px/400 muted grey hint - "Checking for an update...", "You have the latest
// version.", "A new version is ready - reload the page to use it.", "You are offline - the check needs internet." and "Could not
// check. Try again." - and while the check ran the button kept its own label and only greyed out. In progress, action needed and
// failed looked identical until the sentence was read.
//
// The repair gives each state its own class and tone from the app's own tokens, and marks the button busy while it checks. No
// sentence changes; this test drives the states and reads the tone, the weight and the busy flag.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const MUTED = 'rgb(90, 84, 87)';     // --ink2
const INK = 'rgb(31, 26, 28)';       // --ink
const TEAL = 'rgb(58, 138, 119)';    // --teal
const RED = 'rgb(201, 37, 47)';      // --red
const over = new Map();

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (over.has(p)) { const o = over.get(p); res.setHeader('content-type', o.type); res.setHeader('cache-control', 'no-cache'); res.end(o.body); return; }
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const read = () => {
  const btn = document.getElementById('updateCheckBtn');
  const msg = document.getElementById('updateCheckMsg');
  if (!btn || !msg) return { btn: !!btn, msg: !!msg };
  const cs = getComputedStyle(msg);
  return {
    text: (msg.textContent || '').trim(),
    cls: (msg.className || '').trim(),
    color: cs.color,
    weight: cs.fontWeight,
    disabled: btn.disabled,
    busy: btn.getAttribute('aria-busy'),
    label: (btn.textContent || '').trim(),
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-chip-round-'));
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

  const boot = async (lang) => {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } });
    await context.addInitScript((lg) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-offline-told.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg, langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    }, lang || 'en');
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    // The chip lives in the Help section, which starts collapsed; open it the way a person does, by its heading.
    await page.click('#helpHeading');
    await page.waitForFunction(() => document.getElementById('help-body').hidden === false, null, { timeout: 10000 });
    await page.evaluate(() => document.getElementById('updateCheckBtn').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    return { context, page, errors };
  };
  const press = (page) => page.evaluate(() => document.getElementById('updateCheckBtn').click());
  const settle = (page) => page.waitForFunction(() => document.getElementById('updateCheckBtn').disabled === false && document.getElementById('updateCheckMsg').textContent.trim().length > 0, null, { timeout: 20000 });

  try {
    const a = await boot('en');
    const { page, context, errors } = a;

    // 1. While the check runs: the message says it is checking, in the muted tone, and the button says it is busy.
    await press(page);
    await page.waitForTimeout(300);
    const busy = await page.evaluate(read);
    assert.equal(busy.busy, 'true', 'the button must say it is busy while it checks: ' + JSON.stringify(busy));
    assert.equal(busy.disabled, true, 'and must not take a second press: ' + JSON.stringify(busy));
    assert.ok(/vp-chipmsg-checking12528/.test(busy.cls), 'the checking state must be marked: ' + busy.cls);
    assert.equal(busy.color, MUTED, 'and stay in the muted tone it always had: ' + busy.color);
    assert.equal(busy.weight, '400', 'with no extra weight: ' + busy.weight);

    // 2. The same build answers "latest": ordinary ink, heavier, and the busy flag is gone.
    await settle(page);
    await page.waitForTimeout(200);
    const latest = await page.evaluate(read);
    assert.ok(/You have the latest version\./.test(latest.text), 'the same build must still say it is the latest: ' + latest.text);
    assert.ok(/vp-chipmsg-ok12528/.test(latest.cls), 'the latest state must be marked: ' + latest.cls);
    assert.equal(latest.color, INK, 'in the app\'s ordinary ink: ' + latest.color);
    assert.equal(latest.weight, '600', 'and heavier than the checking line: ' + latest.weight);
    assert.equal(latest.busy, null, 'and the button is not busy any more: ' + latest.busy);
    assert.equal(latest.disabled, false, 'and takes a press again: ' + latest.disabled);

    // 3. A deploy that names a new bundle: the one state that asks the person to do something gets its own tone.
    const running = await page.evaluate(() => (document.querySelector('script[src*="app-1."]') || {}).getAttribute('src'));
    const bundle = (running || '').replace(/^\//, '');
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(bundle, 'app-1.deadbeef00.js');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/app-1.deadbeef00.js', { type: 'application/javascript', body: fs.readFileSync(path.join(root, bundle)) });
    await press(page);
    await settle(page);
    await page.waitForTimeout(200);
    const ready = await page.evaluate(read);
    assert.ok(/A new version is ready/.test(ready.text), 'a new build must still say a new version is ready: ' + ready.text);
    assert.ok(/vp-chipmsg-ready12528/.test(ready.cls), 'the ready state must be marked: ' + ready.cls);
    assert.equal(ready.color, TEAL, 'in the app\'s teal, so action needed does not look like a failure: ' + ready.color);
    assert.equal(ready.weight, '600', 'and at the heavier weight: ' + ready.weight);
    // The picture the round is decided by: the chip's own row, with the answer in its tone beside the button.
    await page.evaluate(() => { const m = document.getElementById('updateCheckMsg'); const row = m.parentNode; row.scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(150);
    await page.locator('#updateCheckBtn').locator('xpath=..').screenshot({ path: '/downloads/chip-ready-run.png' });
    over.delete('/index.html'); over.delete('/app-1.deadbeef00.js');

    // 4. A press with no connection: a failure, in the app's red.
    await context.setOffline(true);
    await press(page);
    await page.waitForTimeout(400);
    const offline = await page.evaluate(read);
    assert.ok(/You are offline/.test(offline.text), 'offline still says it needs internet: ' + offline.text);
    assert.ok(/vp-chipmsg-failed12528/.test(offline.cls), 'the failure state must be marked: ' + offline.cls);
    assert.equal(offline.color, RED, 'in the app\'s red: ' + offline.color);
    assert.equal(offline.weight, '600', 'and at the heavier weight: ' + offline.weight);
    await context.setOffline(false);
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    await context.close();

    // 5. The classification follows the app's own sentence, not the English one: in Hindi the answer gets the same tone.
    const h = await boot('hi');
    await press(h.page);
    await settle(h.page);
    await h.page.waitForTimeout(200);
    const hi = await h.page.evaluate(read);
    assert.ok(/[\u0900-\u097F]/.test(hi.text), 'the Hindi chip answers in Devanagari: ' + hi.text);
    assert.ok(/vp-chipmsg-ok12528/.test(hi.cls), 'and the Hindi answer gets the same tone as the English one: ' + hi.cls + ' / ' + hi.text);
    assert.equal(hi.color, INK, 'in the same ink: ' + hi.color);
    assert.deepEqual(h.errors, [], 'the page must run without errors in Hindi: ' + h.errors.join(' | '));
    await h.context.close();

    console.log('states: checking ' + busy.color + '/' + busy.weight + ' busy=' + busy.busy + ' | latest ' + latest.color + '/' + latest.weight + ' | ready ' + ready.color + '/' + ready.weight + ' | failed ' + offline.color + '/' + offline.weight + ' | hindi ' + hi.cls);
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
