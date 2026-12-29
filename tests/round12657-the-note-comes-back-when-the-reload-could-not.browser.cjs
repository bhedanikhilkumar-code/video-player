// Run with: node tests/round-pending-the-note-comes-back-when-the-reload-could-not.browser.cjs
//
// Worker 14, round 12657. The note says "A new version is ready - reload the page to use it." and offers Reload now.
// Measured before this round: a person on a train presses it while the site cannot be reached. The saved shell answers the
// reload, the page comes back on the OLD bundle, and the note is gone - the page looks settled and the update is simply
// forgotten until the next check, which is up to thirty minutes away (and never, if the person closes the tab).
//
// The repair: the press records which bundle the page was running in sessionStorage; the next boot compares that with the
// bundle it actually got. The same bundle means the reload did not deliver the new build, so the same note and the same
// chip come back - the promise is still true, the page just did not keep it yet. One shot: the record is read once and
// cleared, and a press writes a new one.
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

const state = () => {
  const t = document.getElementById('vpToast');
  const offer = t ? t.querySelector('button.vp-offer') : null;
  const el = document.querySelector('script[src*="app-1."]');
  let marker = null;
  try { marker = sessionStorage.getItem('vp-update-reload.v1'); } catch (e) { marker = 'err'; }
  return {
    running: el ? el.getAttribute('src') : null,
    booted: window.__vpMainOk325 === true,
    note: t ? { hidden: !!t.hidden, shown: t.classList.contains('show'), text: (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) } : null,
    chip: offer ? (offer.textContent || '').trim() : null,
    marker: marker,
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-reload-take-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost', '--autoplay-policy=no-user-gesture-required'],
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

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    const first = await page.evaluate(state);
    assert.equal(first.booted, true, 'the page must boot before the deploy: ' + JSON.stringify(first));
    assert.equal(first.note.shown, false, 'no note before a deploy: ' + JSON.stringify(first));

    // The deploy: the document names a new bundle, and that bundle is this one under another name, so the page keeps
    // working either way and the only difference is which name it is running.
    const oldBundle = first.running.replace(/^\//, '');
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(oldBundle, 'app-1.deadbeef00.js');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/app-1.deadbeef00.js', { type: 'application/javascript', body: fs.readFileSync(path.join(root, oldBundle)) });
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return !!(t && t.classList.contains('show') && (t.textContent || '').indexOf('A new version is ready') >= 0);
    }, null, { timeout: 20000 });
    const raised = await page.evaluate(state);
    assert.equal(raised.chip, 'Reload now', 'the note must offer the chip before it is pressed: ' + JSON.stringify(raised));

    // The train: the site is unreachable. The server is closed rather than the context set offline, because Playwright's
    // offline emulation does not stop the service worker's own fetches - a measured trap.
    await new Promise((r) => server.close(r));
    await page.waitForTimeout(700);
    await page.click('#vpToast button.vp-offer', { timeout: 8000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 45000 });
    // Round 13148 (worker 14): the read-back speaks 1.2 s after the page's load event, and the app sets __vpMainOk325
    // while it parses - before the five bundles have finished, so load is later than this line. Reading the state three
    // seconds after the marker read it before the note existed; measured, the note was on screen at the assertion while
    // this check said nothing was there. Wait for the event the read-back is timed from, then for its second.
    await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 45000 }).catch((e) => { throw new Error('round12657-the-note-comes-back-when-the-reload-could-not: the page never finished loading within its timeout - the state this guard measures below is a page that is still loading, so a timeout here is the finding, not a slow box: ' + (e && e.message ? e.message : e)); });
    await page.waitForTimeout(1600);
    const after = await page.evaluate(state).catch(e => ({ error: String(e) }));
    await page.screenshot({ path: '/downloads/reload-note-back.png' });

    assert.equal(after.error, undefined, 'the page must come back from the reload: ' + JSON.stringify(after));
    assert.equal(after.running, first.running, 'the reload cannot have delivered the new build with the site down, so this must still be the old bundle: ' + JSON.stringify(after));
    assert.equal(after.note.shown, true, 'the note must be back, because the update the person pressed for did not arrive: ' + JSON.stringify(after));
    // Round 13148 (worker 14): 12812 made the read-back say why the press did not work, so the note that comes back
    // carries that sentence and not the first raise's. What the guard is about - the note comes back at all, with the
    // one chip - is unchanged.
    assert.ok(/This page is still on the old version - the new one did not load/.test(after.note.text), 'the note must say why the press did not work, in the read-back\'s own sentence: ' + JSON.stringify(after));
    assert.equal(after.chip, 'Reload now', 'and it must offer the chip again: ' + JSON.stringify(after));
    assert.equal(after.marker, null, 'the record of the press is read once and cleared, so a later reload does not resurrect the note: ' + JSON.stringify(after));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    console.log('reload note: ' + JSON.stringify(after));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    await new Promise(r => server.close(r));
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
