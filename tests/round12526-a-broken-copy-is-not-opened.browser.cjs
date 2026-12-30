// Run with: node tests/round-pending-a-broken-copy-is-not-opened.browser.cjs
//
// Worker 14, round 12526. The companion to 12523: a row whose stored bytes are gone keeps its Open chip enabled, and the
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
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });
    await page.waitForFunction(() => {
      const h = document.querySelector('.offline-health437');
      return h && h.hidden === false;
    }, null, { timeout: 30000, polling: 200 });

    const before = await page.evaluate(() => {
      const b = document.querySelector('.offline-open432');
      const v = document.getElementById('lpVideo');
      return { openDisabled: b ? b.disabled : null, playerSrc: v && v.currentSrc ? v.currentSrc.slice(0, 5) : null };
    });

    await page.evaluate(() => document.querySelector('.offline-open432').click());
    await page.waitForFunction(() => {
      const s = (document.getElementById('offlineStatus432') || {}).textContent || '';
      return /could not be opened|Opened offline copy/.test(s);
    }, null, { timeout: 20000, polling: 200 });
    await page.waitForTimeout(1200);

    const after = await page.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return {
        status: (document.getElementById('offlineStatus432') || {}).textContent,
        playerSrc: v && v.currentSrc ? v.currentSrc.slice(0, 5) : null,
        playing: v ? !v.paused && v.currentTime > 0 : false,
        time: v ? v.currentTime : null,
      };
    });

    // What the person is told must match what happened: either an honest refusal, or a copy that really plays.
    if (/could not be opened/.test(after.status || '')) {
      assert.equal(after.playing, false, 'a refused copy must not be playing: ' + JSON.stringify(after));
      assert.equal(after.status, 'That offline copy could not be opened. Save the original file again.', 'the refusal must be the app\'s own sentence: ' + JSON.stringify(after));
    } else {
      assert.equal(after.playing, true, 'a copy reported as opened must actually play: ' + JSON.stringify(after));
    }
    console.log('a broken copy is not opened: ' + JSON.stringify({ before, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
