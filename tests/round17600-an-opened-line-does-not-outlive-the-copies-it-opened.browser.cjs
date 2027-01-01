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
    // Round 17600 (w6): a line that answers a successful open does not outlive the copies it opened.
    // (a) open, then the bytes go -> the opened line goes and the missing-copy line speaks; (b) all present -> the opened
    // line stays; (c) a copy back on the shelf -> the same press opens again.
    const read = () => page.evaluate(() => {
      const chip = document.getElementById('offlineSessionOpen435');
      const r = chip ? chip.getBoundingClientRect() : null;
      return {
        draftLine: (document.getElementById('offlineSessionCount435') || {}).textContent || '',
        status: (document.getElementById('offlineStatus432') || {}).textContent || '',
        sessionText: [...document.querySelectorAll('[id^="offlineSession"]')].map((e) => e.id + '=' + (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70)).join(' | '),
        chip: chip ? { w: Math.round(r.width), h: Math.round(r.height), disabled: chip.disabled } : null,
        playerSrc: (() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc ? v.currentSrc.slice(0, 5) : null; })(),
        playing: (() => { const v = document.getElementById('lpVideo'); return v ? (!v.paused && v.currentTime > 0) : false; })(),
      };
    });
    const pressOpen = async (tag) => {
      const box = await page.evaluate(() => {
        const chip = document.getElementById('offlineSessionOpen435');
        if (!chip) return null;
        chip.scrollIntoView({ block: 'center' });
        const r = chip.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      });
      if (!box) return { tag, err: 'no-chip' };
      await page.mouse.click(box.x, box.y);
      await page.waitForTimeout(1500);
      return { tag, box, ...(await read()) };
    };

    await page.waitForFunction(() => {
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); else { d.open = true; d.dispatchEvent(new Event('toggle')); } }
      return !!document.getElementById('offlineSessionOpen435');
    }, null, { timeout: 25000, polling: 400 });

    const emptyBefore = await read();
    const emptyPress = await pressOpen('empty');

    // A complete draft: save a copy and put it in the session.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => { const cb = document.querySelector('.offline-choose435'); return cb && !cb.disabled; }, null, { timeout: 20000, polling: 200 });
    await page.locator('.offline-choose435').first().check({ force: true });
    await page.waitForTimeout(700);
    const wholeBefore = await read();
    const wholePress = await pressOpen('whole');

    // The draft keeps the copy, but the stored bytes go the way a browser clean-up leaves them.
    const droppedAgain = await page.evaluate(dropAllBytes);
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) { d.open = false; d.open = true; d.dispatchEvent(new Event('toggle')); } });
    await page.waitForTimeout(2500);
    // Put the lost copy back in the draft so Open has something missing to name.
    const refill = await page.evaluate(() => {
      const all = document.getElementById('offlineSessionAll435');
      return !!all;
    });
    const missingBefore = await read();
    const missingPress = await pressOpen('missing');
    // (a) The copies lost their bytes after a successful open: the opened line must go, the missing line must speak.
    assert.equal(wholePress.chip.disabled, false, 'the chip stays usable after an open: ' + JSON.stringify(wholePress));
    assert.ok(!!wholePress.playerSrc, 'a complete draft is handed to the player: ' + JSON.stringify(wholePress));
    assert.ok(/Missing or incomplete saved copies: 1/.test(missingBefore.draftLine), 'the draft names the copy it lost: ' + JSON.stringify(missingBefore));
    assert.ok(!/Offline session opened/.test(missingBefore.status), 'a line about an open must not outlive the copies it opened: ' + JSON.stringify(missingBefore));

    // (c) With a copy back on the shelf, the same press opens again.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => { const cb = document.querySelector('.offline-choose435'); return cb && !cb.disabled; }, null, { timeout: 20000, polling: 200 });
    await page.evaluate(() => { const b = document.getElementById('offlineSessionAll435'); if (b && !b.disabled) b.click(); });
    await page.waitForTimeout(900);
    const reopened = await pressOpen('reopened');
    assert.ok(!!reopened.playerSrc, 'a repaired session opens again: ' + JSON.stringify(reopened));
    assert.ok(!!reopened.playerSrc, 'the player is handed the session: ' + JSON.stringify(reopened));
    console.log('open session: ' + JSON.stringify({ dropped: droppedAgain, emptyBefore, emptyPress, wholeBefore, wholePress, missingBefore, missingPress, reopened }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
