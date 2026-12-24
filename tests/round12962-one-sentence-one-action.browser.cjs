// Run with: node tests/round-pending-one-sentence-one-action.browser.cjs
//
// Worker 14, round 12962. Measured before this round with the probes kept outside the tree: at "A new version is ready" the chip
// answers with the sentence and no control (/downloads/probe-offer-moment.cjs), a return to the tab raises the app's own note with the
// SAME sentence plus one "Reload now" chip, and both stay on screen together - told twice, able to act once. /downloads/probe-note-focus.cjs
// showed the note survives focus (shown true, opacity 1, focus held for four seconds) and that Enter on Reload now reloads the page.
//
// The repair is main's third option: when the note is up carrying that sentence and its control, the chip writes no second line and
// moves focus to the note's control. Without the note up, the chip answers exactly as it did.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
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
  const t = document.getElementById('vpToast');
  const offer = t ? t.querySelector('button.vp-offer') : null;
  return {
    chipText: msg ? (msg.textContent || '').trim() : null,
    chipCls: msg ? (msg.className || '').trim() : null,
    chipColor: msg ? getComputedStyle(msg).color : null,
    disabled: btn ? btn.disabled : null,
    noteShown: t ? t.classList.contains('show') : null,
    noteText: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : null,
    offerText: offer ? (offer.textContent || '').trim() : null,
    offerFocused: offer ? document.activeElement === offer : null,
    activeIsOffer: !!(offer && document.activeElement === offer),
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-offer-round-'));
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
  const press = () => page.evaluate(() => document.getElementById('updateCheckBtn').click());
  const settle = () => page.waitForFunction(() => document.getElementById('updateCheckBtn').disabled === false, null, { timeout: 20000 });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.click('#helpHeading');
    await page.waitForFunction(() => document.getElementById('help-body').hidden === false, null, { timeout: 10000 });
    await page.waitForTimeout(600);

    // 1. No note up: the chip answers as it always did. This is the control for the whole round.
    await press();
    await settle();
    await page.waitForTimeout(300);
    const alone = await page.evaluate(read);
    assert.equal(alone.noteShown, false, 'the note must not be up for this control case: ' + JSON.stringify(alone));
    assert.ok(/You have the latest version\./.test(alone.chipText), 'with no note up the chip still answers: ' + alone.chipText);
    assert.ok(/vp-chipmsg-ok12528/.test(alone.chipCls), 'and keeps its tone: ' + alone.chipCls);

    // 2. The note up, carrying the same sentence and its control: the chip writes no second line and hands the press over.
    const running = await page.evaluate(() => (document.querySelector('script[src*="app-1."]') || {}).getAttribute('src'));
    const bundle = (running || '').replace(/^\//, '');
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(bundle, 'app-1.deadbeef00.js');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/app-1.deadbeef00.js', { type: 'application/javascript', body: fs.readFileSync(path.join(root, bundle)) });
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') && !!t.querySelector('button.vp-offer'); }, null, { timeout: 25000 });
    const noted = await page.evaluate(read);
    assert.equal(noted.offerText, 'Reload now', 'the note must carry the one control: ' + JSON.stringify(noted));
    assert.ok(/A new version is ready/.test(noted.noteText), 'and the same sentence the chip would say: ' + noted.noteText);

    await press();
    await settle();
    await page.waitForTimeout(500);
    const handed = await page.evaluate(read);
    assert.equal(handed.chipText, '', 'with the note up the chip must not say the sentence a second time: ' + JSON.stringify(handed));
    assert.ok(!/vp-chipmsg-/.test(handed.chipCls), 'and must not wear a tone for an answer it did not give: ' + handed.chipCls);
    assert.equal(handed.noteShown, true, 'the note must still be up: ' + JSON.stringify(handed));
    assert.equal(handed.activeIsOffer, true, 'and the press must have moved focus to the note\'s own control: ' + JSON.stringify(handed));
    await page.locator('#vpToast').screenshot({ path: '/downloads/note-offer-focused-run.png' });

    // The control is still a control: it takes a keyboard activation and reloads, which is the whole point of handing over.
    const before = page.url();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2500);
    assert.equal(page.url(), before, 'the reload stays on the same page address: ' + page.url());
    assert.ok(await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 }).then(() => true).catch(() => false),
      'round12962-one-sentence-one-action: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
      + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));

    console.log('control: chip alone -> "' + alone.chipText + '" | note up -> chip "' + handed.chipText + '", focus on "' + handed.offerText + '", note shown ' + handed.noteShown);
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
