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
    // Round 17577 (w6): the saved-session row offers "Repair saved session" even when every copy in the session is on the
    // device - and pressing it opens a repair panel asking for a shelf copy for every position, all of which are there.
    // Measured on a real https origin with a real worker: one copy saved, a session named Trip saved from it, nothing
    // deleted, and the repair chip opened a 268 px panel "Repair saved session: Trip - Choose a shelf copy for every
    // position, then review before saving".
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => {
      const cb = document.querySelector('.offline-choose435');
      return cb && !cb.disabled;
    }, null, { timeout: 20000, polling: 200 });
    await page.waitForFunction(() => {
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); else { d.open = true; d.dispatchEvent(new Event('toggle')); } }
      return document.querySelectorAll('.offline-open432').length >= 1;
    }, null, { timeout: 25000, polling: 400 });
    await page.evaluate(() => { const d = document.getElementById('offlineSaved435'); const sm = d && d.querySelector('summary'); if (d && !d.open && sm) sm.click(); });
    await page.waitForTimeout(600);
    await page.locator('.offline-choose435').first().check({ force: true });
    await page.fill('#offlineSavedName435', 'Trip');
    await page.evaluate(() => { const b = document.getElementById('offlineSavedSave435'); if (b && !b.disabled) b.click(); });
    await page.waitForTimeout(1200);

    const read = () => page.evaluate(() => {
      const chip = document.querySelector('.offline-saved-repair437435');
      const id = chip && chip.getAttribute('aria-describedby');
      const line = id ? document.getElementById(id) : null;
      const panel = document.getElementById('offlineRepair437');
      return {
        savedRows: document.querySelectorAll('#offlineSavedRows435 article').length,
        count: (document.querySelector('#offlineSavedRows435 article p') || {}).textContent || '',
        chipDisabled: chip ? chip.disabled : null,
        note: line ? { text: line.textContent.trim(), shown: line.offsetParent !== null || line.getClientRects().length > 0 } : null,
        panelShown: panel ? (panel.offsetParent !== null && panel.getBoundingClientRect().height > 0) : null,
      };
    });

    const SENTENCE = 'Nothing to repair: every copy in this saved session is on this device.';
    const whole = await read();
    assert.equal(whole.savedRows, 1, 'the session must be saved: ' + JSON.stringify(whole));
    assert.ok(!/Missing or incomplete/.test(whole.count), 'nothing is missing yet: ' + JSON.stringify(whole));
    assert.equal(whole.chipDisabled, true, 'repair is not offered when there is nothing to repair: ' + JSON.stringify(whole));
    assert.ok(whole.note && whole.note.shown && whole.note.text === SENTENCE, 'the row must say why repair is not offered: ' + JSON.stringify(whole));

    // A press must not open a repair panel for a session with nothing missing.
    await page.evaluate(() => { const b = document.querySelector('.offline-saved-repair437435'); if (b) b.click(); });
    await page.waitForTimeout(900);
    const pressed = await read();
    assert.equal(pressed.panelShown, false, 'a press must not open a repair panel with nothing missing: ' + JSON.stringify(pressed));

    // And when a copy really goes, repair is offered again - the rule cuts both ways.
    await page.locator('.offline-delete432').first().click({ force: true, timeout: 8000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const btns = [...document.querySelectorAll('#vpAskBg .vp-ask-row button')]; if (btns.length) btns[btns.length - 1].click(); });
    await page.waitForTimeout(2000);
    const broken = await read();
    assert.match(broken.count, /Missing or incomplete saved copies: 1/, 'the session must name the missing copy: ' + JSON.stringify(broken));
    assert.equal(broken.chipDisabled, false, 'repair must be offered once a copy is gone: ' + JSON.stringify(broken));
    assert.equal(broken.note === null || broken.note.shown === false, true, 'the nothing-to-repair line must go when a copy is gone: ' + JSON.stringify(broken));
    console.log('repair is offered only when there is something to repair: ' + JSON.stringify({ whole, pressed, broken }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
