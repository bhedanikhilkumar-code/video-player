// Run with: node tests/round10504-removing-a-shelf-copy-asks-first.browser.cjs
//
// Worker 14, round 10504. Seventh component of the offline/update surface: the shelf row's "Remove offline copy" chip
// (.offline-delete432) and the confirm it opens. This is the destructive control here, and the copy it removes is the
// one thing a person has when the network is gone, so the round asks three things beyond the usual bar: does it ask
// before removing, is the ask reachable and readable without a mouse, and what does a cancel cost.
//
// Measured: the chip is 46 px in en, hi and gu with translated labels; pressing it opens a .vp-ask-card with
// role="dialog", aria-modal="true", aria-labelledby="vpAskMessage", the question "Remove this offline copy? The original
// file stays on your device." and two 46 px buttons, Cancel and Remove offline copy; nothing is removed while the ask is
// open (row and IndexedDB blob both still there); cancel leaves both in place; confirming removes both.
//
// Shown able to fail, by name: make the chip remove without waiting for the answer and the "nothing removed before the
// answer" assertion fails; delete role="dialog" from the card and the dialog assertion fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const CLIP = '/tmp/t.mp4';
const MIN = 44;

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}
const rows = (page) => page.evaluate(() => document.querySelectorAll('#offlineRows432 article').length);
const blobs = (page) => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const n = await new Promise((res, rej) => { const tx = db.transaction('files', 'readonly'), q = tx.objectStore('files').count(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  db.close();
  return n;
});
const ask = (page) => page.evaluate(() => {
  const card = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).filter(function (c) { return c.offsetParent !== null; })[0];
  if (!card) return null;
  const labelId = card.getAttribute('aria-labelledby');
  const label = labelId ? document.getElementById(labelId) : null;
  return {
    role: card.getAttribute('role'), modal: card.getAttribute('aria-modal'), labelled: labelId,
    question: label ? label.textContent.trim() : card.textContent.trim().slice(0, 120),
    focusInside: card.contains(document.activeElement),
    buttons: Array.from(card.querySelectorAll('button')).map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }),
  };
});
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10504-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'] });
  const seen = {};
  try {
    for (const lang of ['en', 'hi', 'gu']) {
      const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
      await ctx.addInitScript((l) => {
        try {
          localStorage.setItem('vp-tour.v1', '1');
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
          localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
        } catch (e) {}
      }, lang);
      const page = await ctx.newPage();
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
      await page.setInputFiles('#offlineFiles432', CLIP);
      await page.waitForTimeout(2500);

      const chip = await page.evaluate(() => { const b = document.querySelector('.offline-delete432'); const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { label: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), border: cs.borderTopColor }; });
      assert.equal(chip.h >= MIN, true, 'the remove chip must be at least ' + MIN + ' px tall in ' + lang + ': ' + JSON.stringify(chip));
      assert.equal(chip.w >= MIN, true, 'the remove chip must be at least ' + MIN + ' px wide in ' + lang + ': ' + JSON.stringify(chip));

      const before = { rows: await rows(page), blobs: await blobs(page) };
      assert.equal(before.rows, 1, 'the copy must be on the shelf before the ask in ' + lang + ': ' + JSON.stringify(before));

      await page.evaluate(() => document.querySelector('.offline-delete432').click());
      await page.waitForTimeout(700);
      const card = await ask(page);
      assert.notEqual(card, null, 'pressing remove must ask before removing in ' + lang);
      assert.equal(card.role, 'dialog', 'the ask must be a dialog in ' + lang + ': ' + JSON.stringify(card.role));
      assert.equal(card.modal, 'true', 'the ask must be modal in ' + lang + ': ' + JSON.stringify(card.modal));
      assert.equal(card.focusInside, true, 'focus must move into the ask in ' + lang + ': ' + JSON.stringify(card));
      assert.equal(card.buttons.length, 2, 'the ask must offer two answers in ' + lang + ': ' + JSON.stringify(card.buttons));
      card.buttons.forEach(b => assert.equal(b.h >= MIN, true, 'every answer must be at least ' + MIN + ' px tall in ' + lang + ': ' + JSON.stringify(b)));

      const during = { rows: await rows(page), blobs: await blobs(page) };
      assert.equal(during.rows, before.rows, 'nothing may be removed before the answer in ' + lang + ': ' + JSON.stringify(during));
      assert.equal(during.blobs, before.blobs, 'no bytes may be dropped before the answer in ' + lang + ': ' + JSON.stringify(during));

      // Cancel: the copy and its bytes stay.
      await page.keyboard.press("Escape");
      await page.waitForTimeout(700);
      const afterCancel = { rows: await rows(page), blobs: await blobs(page), ask: await ask(page) };
      assert.equal(afterCancel.rows, 1, 'cancel must leave the copy on the shelf in ' + lang + ': ' + JSON.stringify(afterCancel));
      assert.equal(afterCancel.blobs, before.blobs, 'cancel must leave the bytes in place in ' + lang + ': ' + JSON.stringify(afterCancel));
      assert.equal(afterCancel.ask, null, 'cancel must close the ask in ' + lang);

      // Confirm: the row and its bytes go.
      await page.evaluate(() => document.querySelector('.offline-delete432').click());
      await page.waitForTimeout(600);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1200);
      const afterYes = { rows: await rows(page), blobs: await blobs(page) };
      assert.equal(afterYes.rows, 0, 'confirming must remove the row in ' + lang + ': ' + JSON.stringify(afterYes));
      assert.equal(afterYes.blobs, 0, 'confirming must remove the bytes in ' + lang + ': ' + JSON.stringify(afterYes));

      seen[lang] = { label: chip.label, question: card.question, buttons: card.buttons.map(b => b.t), h: chip.h };
      await ctx.close();
    }
    assert.notEqual(seen.hi.label, seen.en.label, 'the remove label must be translated: ' + JSON.stringify(seen.hi.label));
    assert.notEqual(seen.gu.label, seen.en.label, 'the remove label must be translated: ' + JSON.stringify(seen.gu.label));
    assert.notEqual(seen.hi.question, seen.en.question, 'the question must be translated: ' + JSON.stringify(seen.hi.question));
    assert.notEqual(seen.gu.question, seen.en.question, 'the question must be translated: ' + JSON.stringify(seen.gu.question));
    console.log('removing a shelf copy asks first: ' + JSON.stringify({ chip: seen.en.h, labels: { en: seen.en.label, hi: seen.hi.label, gu: seen.gu.label }, question: seen.en.question, buttons: seen.en.buttons }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
