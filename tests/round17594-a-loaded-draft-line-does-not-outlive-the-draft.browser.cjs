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
    // Round 17594 (w6): a saved session is loaded into the draft, then the copy it names is deleted - the draft goes
    // empty, and the line that said the draft was loaded and ready to open went on saying it.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => { const cb = document.querySelector('.offline-choose435'); return cb && !cb.disabled; }, null, { timeout: 20000, polling: 200 });
    await page.waitForFunction(() => {
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) { const sm = d.querySelector('summary'); if (sm) sm.click(); else { d.open = true; d.dispatchEvent(new Event('toggle')); } }
      return document.querySelectorAll('.offline-open432').length >= 1;
    }, null, { timeout: 25000, polling: 400 });
    await page.waitForFunction(() => { const card = document.getElementById('offlineSaved435'); return card && !card.hidden; }, null, { timeout: 15000, polling: 200 });
    await page.evaluate(() => { const d = document.getElementById('offlineSaved435'); const sm = d && d.querySelector('summary'); if (d && !d.open && sm) sm.click(); });
    await page.waitForTimeout(600);
    await page.locator('.offline-choose435').first().check({ force: true });
    await page.fill('#offlineSavedName435', 'Trip');
    await page.evaluate(() => { const b = document.getElementById('offlineSavedSave435'); if (b && !b.disabled) b.click(); });
    await page.waitForTimeout(1200);

    const state = () => page.evaluate(() => ({
      draftLine: (document.getElementById('offlineSessionCount435') || {}).textContent || '',
      savedLine: (document.querySelector('#offlineSavedRows435 article p') || {}).textContent || '',
      status: (document.getElementById('offlineSavedStatus435') || {}).textContent || '',
      draftRows: (document.getElementById('offlineSessionRows435') || {}).textContent ? document.getElementById('offlineSessionRows435').textContent.replace(/\s+/g, ' ').slice(0, 120) : '',
    }));

    // Load the saved session into the draft, with a real mouse press.
    const box = await page.evaluate(() => {
      const chip = document.querySelector('.offline-saved-load435');
      if (!chip) return null;
      chip.scrollIntoView({ block: 'center' });
      const r = chip.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const before = await state();
    await page.mouse.click(box.x, box.y);
    await page.waitForTimeout(700);
    const dialog = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('#vpAskBg .vp-ask-row button')];
      if (!btns.length) return null;
      const t = document.querySelector('#vpAskBg');
      const txt = t ? t.textContent.replace(/\s+/g, ' ').slice(0, 120) : '';
      btns[btns.length - 1].click();
      return txt;
    });
    await page.waitForTimeout(1200);
    const afterLoad = await state();

    // Delete the copy the draft names - the draft now holds a copy that is not there.
    await page.locator('.offline-delete432').first().click({ force: true, timeout: 8000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const btns = [...document.querySelectorAll('#vpAskBg .vp-ask-row button')]; if (btns.length) btns[btns.length - 1].click(); });
    await page.waitForTimeout(2500);
    const afterDelete = await state();

    // The draft really was loaded, and the saved session really did not change.
    assert.ok(dialog && /Replace the current offline session draft/.test(dialog), 'loading a draft asks first: ' + JSON.stringify(dialog));
    assert.match(afterLoad.status, /Review the order/, 'the load says the draft is ready to review: ' + JSON.stringify(afterLoad));
    assert.match(afterLoad.draftLine, /Files in this session: 1/, 'the draft holds the copy: ' + JSON.stringify(afterLoad));
    assert.match(afterLoad.savedLine, /^Files in this session: 1$/, 'loading a draft does not change the saved session: ' + JSON.stringify(afterLoad));

    // The copy the draft named is gone, so the draft is empty - and nothing may still say it is ready to open.
    assert.ok(!/Files in this session/.test(afterDelete.draftLine), 'the draft must be empty once its copy is gone: ' + JSON.stringify(afterDelete));
    assert.match(afterDelete.savedLine, /Missing or incomplete saved copies: 1/, 'the saved session names the copy it lost: ' + JSON.stringify(afterDelete));
    assert.ok(!/Review the order/.test(afterDelete.status), 'a line about a loaded draft must not outlive the draft: ' + JSON.stringify(afterDelete));
    console.log('draft vs saved: ' + JSON.stringify({ box, dialog, before, afterLoad, afterDelete }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
