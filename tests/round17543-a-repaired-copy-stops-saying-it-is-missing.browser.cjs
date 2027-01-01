// Run with: node tests/round17538-a-repaired-copy-stops-saying-it-is-missing.browser.cjs
//
// Worker 6, round 17538, on the seam round 12526 opened. The companion to 12523: a row whose stored bytes are gone keeps its Open chip enabled, and the
// download chip refuses honestly. Open is the same trap with a worse landing - a person who presses it expects the player
// to open something. This measures what actually happens: the chip's state, the sentence the app gives, and whether the
// player is handed anything at all.
//
// Measured on a real https origin with a real worker: a copy is saved, its stored blob is removed the way a browser
// clean-up leaves it, the page is reloaded, and the Open chip on that row is pressed.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14657: the /tmp fixture this guard names, written if missing

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
const CLIP = fs.readFileSync('/tmp/clip.webm');

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (name === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(CLIP); }
  try {
    const b = fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

function dropAllBytes() {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], 'readwrite');
      const files = tx.objectStore('files');
      const keys = files.getAllKeys();
      let dropped = 0;
      keys.onsuccess = () => { for (const k of keys.result || []) { files.delete(k); dropped++; } };
      tx.oncomplete = () => { resolve({ dropped }); d.close(); };
      tx.onerror = tx.onabort = () => { resolve({ error: 'tx' }); d.close(); };
    };
  });
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pend-'));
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 1, null, { timeout: 60000, polling: 200 });

    const dropped = await page.evaluate(dropAllBytes);
    assert.equal(dropped.dropped, 1, 'the measurement must remove the stored bytes: ' + JSON.stringify(dropped));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    // Round 17538 (w6): a broken row's two chips each wrote a line saying why they were disabled, and re-saving the file
    // (the repair the row itself asks for) enabled the chips and put the count line back to "Offline files: 1" - while
    // both lines stayed on the page, still saying the copy was missing. This measures the whole trip: the row explains
    // itself while it is broken, and the explanation goes when the copy is repaired.
    await page.waitForFunction(() => {
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); else { d.open = true; d.dispatchEvent(new Event('toggle')); } }
      return document.querySelectorAll('.offline-open432').length === 1;
    }, null, { timeout: 25000, polling: 400 });

    const SENTENCE = 'Saved copy is missing or incomplete. Re-save the original file to repair it.';
    const broken = await page.evaluate((SENT) => {
      const b = document.querySelector('.offline-open432');
      const said = [...document.querySelectorAll('.why')].filter((e) => (e.textContent || '').trim() === SENT && e.offsetParent !== null);
      return { openDisabled: b ? b.disabled : null, whyLines: said.length, whyIds: said.map((e) => e.id) };
    }, SENTENCE);
    assert.equal(broken.openDisabled, true, 'the Open chip on a broken row must be disabled: ' + JSON.stringify(broken));
    assert.equal(broken.whyLines, 2, 'each disabled chip explains itself while the copy is broken: ' + JSON.stringify(broken));

    // The repair the row asks for: save the file again.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => {
      const b = document.querySelector('.offline-open432');
      return b && b.disabled === false;
    }, null, { timeout: 20000, polling: 200 });
    await page.waitForTimeout(1200);

    const repaired = await page.evaluate((SENT) => {
      const b = document.querySelector('.offline-open432');
      const said = [...document.querySelectorAll('.why')].filter((e) => (e.textContent || '').trim() === SENT);
      const cnt = document.getElementById('offlineCount432');
      return {
        openDisabled: b ? b.disabled : null,
        whyLines: said.length,
        whyShown: said.filter((e) => e.offsetParent !== null).length,
        describedBy: b ? b.getAttribute('aria-describedby') : null,
        countLine: cnt ? cnt.textContent.trim() : '',
      };
    }, SENTENCE);
    assert.equal(repaired.openDisabled, false, 're-saving the file must enable the Open chip: ' + JSON.stringify(repaired));
    assert.match(repaired.countLine, /^Offline files: 1/, 'the count line must count the repaired copy: ' + JSON.stringify(repaired));
    assert.equal(repaired.whyShown, 0, 'a repaired row must not still say its copy is missing: ' + JSON.stringify(repaired));
    assert.equal(repaired.whyLines, 0, 'the reason line must be removed, not merely hidden: ' + JSON.stringify(repaired));
    assert.ok(!repaired.describedBy || !/why-offline-/.test(repaired.describedBy), 'the chip must not point at a reason that no longer holds: ' + JSON.stringify(repaired));
    console.log('a repaired copy stops saying it is missing: ' + JSON.stringify({ broken, repaired }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
