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

    // The other side of the same rule: a copy that IS there can still go into a session and be saved.
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); } });
    await page.waitForTimeout(600);
    const goodBox = await page.evaluate(() => {
      const cb = document.querySelector('.offline-row432 input[type=checkbox]');
      return { hasBox: !!cb, disabled: cb ? cb.disabled : null };
    });
    assert.equal(goodBox.disabled, false, 'a copy that is there must stay selectable: ' + JSON.stringify(goodBox));
    await page.locator('.offline-row432 input[type=checkbox]').first().click({ force: true });
    await page.waitForTimeout(500);
    const goodSession = await page.evaluate(() => ({
      checked: (document.querySelector('.offline-row432 input[type=checkbox]') || {}).checked,
      saveDisabled: (document.getElementById('offlineSavedSave435') || {}).disabled,
    }));
    assert.equal(goodSession.checked, true, 'a good copy must be selectable: ' + JSON.stringify(goodSession));
    assert.equal(goodSession.saveDisabled, false, 'a session of good copies must be saveable: ' + JSON.stringify(goodSession));

    const dropped = await page.evaluate(dropAllBytes);
    assert.equal(dropped.dropped, 1, 'the measurement must remove the stored bytes: ' + JSON.stringify(dropped));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    // Round 17566 (w6): a row whose saved bytes are gone says so, disables its Open and download chips (round 16502)
    // and still offers "Include in offline session" - so a session can be built out of a copy that is not there. Measured
    // on a real https origin with a real worker: the box is enabled on a broken row, checking it reads "Files in this
    // session: 1 - Missing or incomplete saved copies: 1", and "Save new offline session" stays enabled, so the shelf will
    // save a session that cannot restore anything.
    await page.waitForFunction(() => {
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); else { d.open = true; d.dispatchEvent(new Event('toggle')); } }
      return document.querySelectorAll('.offline-open432').length === 1;
    }, null, { timeout: 25000, polling: 400 });

    const SENTENCE = 'Saved copy is missing or incomplete. Re-save the original file to repair it.';
    const box = await page.evaluate(() => {
      const cb = document.querySelector('.offline-row432 input[type=checkbox]');
      const id = cb && cb.getAttribute('aria-describedby');
      const line = id ? document.getElementById(id) : null;
      return {
        hasBox: !!cb,
        disabled: cb ? cb.disabled : null,
        describedBy: line ? { text: line.textContent.trim(), shown: line.offsetParent !== null || line.getClientRects().length > 0 } : null,
        saveDisabled: (document.getElementById('offlineSavedSave435') || {}).disabled,
      };
    });
    assert.equal(box.hasBox, true, 'the shelf row must offer the session box: ' + JSON.stringify(box));
    assert.equal(box.disabled, true, 'a copy that is not there cannot be put in a session: ' + JSON.stringify(box));
    assert.ok(box.describedBy && box.describedBy.shown && box.describedBy.text === SENTENCE,
      'the box must say why it is disabled: ' + JSON.stringify(box));

    // A press on it must not put the broken copy in the session either.
    await page.locator('.offline-row432 input[type=checkbox]').first().click({ force: true });
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => {
      const cb = document.querySelector('.offline-row432 input[type=checkbox]');
      const sc = document.getElementById('offlineSessionCount435');
      const save = document.getElementById('offlineSavedSave435');
      return { checked: cb ? cb.checked : null, sessionCount: sc ? sc.textContent.trim() : '', saveDisabled: save ? save.disabled : null };
    });
    assert.equal(after.checked, false, 'a disabled box must not end up checked: ' + JSON.stringify(after));
    assert.ok(!/Files in this session/.test(after.sessionCount || ''), 'a broken copy must not enter the session: ' + JSON.stringify(after));
    assert.equal(after.saveDisabled, true, 'a session with nothing restorable in it cannot be saved: ' + JSON.stringify(after));
    console.log('a broken copy cannot go into an offline session: ' + JSON.stringify({ box, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
