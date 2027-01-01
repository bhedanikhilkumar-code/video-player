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
    // Round 16502 (w14) replaced the design this guard was written against: a broken row's chips used to stay live and
    // answer "That offline copy could not be opened." when pressed. They are disabled now and carry the reason, so the
    // press is no longer the measurement - the chips' state and the row's own sentence are. The shelf is also rebuilt
    // during boot, which closes a details opened before the rebuild, so the row is reached the way a person reaches it:
    // by opening the shelf, then reading what the row says.
    await page.waitForFunction(() => {
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); else { d.open = true; d.dispatchEvent(new Event('toggle')); } }
      return document.querySelectorAll('.offline-open432').length === 1;
    }, null, { timeout: 25000, polling: 400 });
    await page.waitForFunction(() => {
      const h = document.querySelector('.offline-health437');
      return h && h.hidden === false;
    }, null, { timeout: 20000, polling: 200 });

    const before = await page.evaluate(() => {
      const b = document.querySelector('.offline-open432');
      const dl = document.querySelector('.offline-export435');
      const h = document.querySelector('.offline-health437');
      const cnt = document.getElementById('offlineCount432');
      const v = document.getElementById('lpVideo');
      const why = (el) => {
        const id = el && el.getAttribute && el.getAttribute('aria-describedby');
        const line = id ? document.getElementById(id) : null;
        return line ? { text: line.textContent.trim(), shown: line.offsetParent !== null || line.getClientRects().length > 0 } : null;
      };
      return {
        openDisabled: b ? b.disabled : null,
        downloadDisabled: dl ? dl.disabled : null,
        openWhy: why(b),
        downloadWhy: why(dl),
        healthShown: h ? h.hidden === false : null,
        healthText: h ? h.textContent.trim() : '',
        countLine: cnt ? cnt.textContent.trim() : '',
        playerSrc: v && v.currentSrc ? v.currentSrc.slice(0, 5) : null,
      };
    });

    await page.evaluate(() => document.querySelector('.offline-open432').click());
    await page.waitForTimeout(1500);

    const after = await page.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return {
        status: (document.getElementById('offlineStatus432') || {}).textContent,
        playerSrc: v && v.currentSrc ? v.currentSrc.slice(0, 5) : null,
        playing: v ? !v.paused && v.currentTime > 0 : false,
        time: v ? v.currentTime : null,
      };
    });

    // The row must say, before anyone presses anything, that its saved copy is gone - and neither chip may offer to work.
    const SENTENCE = 'Saved copy is missing or incomplete. Re-save the original file to repair it.';
    assert.equal(before.openDisabled, true, 'the Open chip on a broken row must be disabled: ' + JSON.stringify(before));
    assert.equal(before.downloadDisabled, true, 'the download chip on a broken row must be disabled: ' + JSON.stringify(before));
    assert.equal(before.healthShown, true, 'the broken row must carry its health line: ' + JSON.stringify(before));
    assert.equal(before.healthText, SENTENCE, 'the health line must be the app\'s own sentence: ' + JSON.stringify(before));
    assert.ok(before.openWhy && before.openWhy.shown && before.openWhy.text === SENTENCE, 'the Open chip must point at the reason it is disabled: ' + JSON.stringify(before));
    assert.ok(before.downloadWhy && before.downloadWhy.shown && before.downloadWhy.text === SENTENCE, 'the download chip must point at the reason it is disabled: ' + JSON.stringify(before));
    assert.match(before.countLine, /1 broken copy needs saving again/, 'the count line must name the broken copy: ' + JSON.stringify(before));
    // And the player must never be handed a copy whose bytes are gone, whether or not a press gets through.
    assert.equal(after.playing, false, 'a broken copy must never be playing: ' + JSON.stringify(after));
    assert.equal(after.playerSrc, null, 'the player must not be handed a broken copy: ' + JSON.stringify(after));
    assert.ok(!/could not be opened/.test(after.status || ''), 'a disabled chip must not answer as if it had been pressed: ' + JSON.stringify(after));
    console.log('a broken copy is not opened: ' + JSON.stringify({ before, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
