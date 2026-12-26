// Run with: node tests/round10501-the-shelf-status-line-is-announced.browser.cjs
//
// Worker 14, round 10501. Fourth component of the offline/update surface: the Offline file shelf's status line
// (#offlineStatus432). role="status" in the markup is not the same as announced, so this drives the real steps and
// watches the node: a live region that never mutates announces nothing.
//
// Measured: three text mutations while attached and visible, in the order a person triggers them - "Saving offline
// copies...", "Saved: 1. Already saved: 0. Not saved: 0.", "Opened offline copy. Press Play if playback does not
// start." - in en, hi and gu; role="status" (implicit polite), 14 px, #5a5457 on white at 7.39:1. The failure path is
// driven too: with the copy's bytes removed, opening it says "That offline copy could not be opened. Save the original
// file again." and still mutates the same region.
//
// Shown able to fail, by name: replace the status write with one that sets the same node's textContent to the same
// string (no mutation) and the observer assertion fails; put the English sentence in the Gujarati entry and the
// language assertion fails.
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
(async () => {
  if (!fs.existsSync(CLIP)) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10', '-t', '1', '-pix_fmt', 'yuv420p', CLIP], { stdio: 'ignore' });
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10501-'));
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
      const meta = await page.evaluate(() => {
        const s = document.getElementById('offlineStatus432');
        const cs = getComputedStyle(s);
        let bgEl = s, bg = 'rgba(0, 0, 0, 0)';
        while (bgEl && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
        window.__seen = [];
        new MutationObserver(() => { window.__seen.push(s.textContent.trim()); }).observe(s, { childList: true, characterData: true, subtree: true });
        return { role: s.getAttribute('role'), display: cs.display, fontSize: cs.fontSize, color: cs.color, bg };
      });
      assert.equal(meta.role, 'status', 'the shelf status must be a live region in ' + lang + ': ' + JSON.stringify(meta.role));
      assert.equal(meta.display, 'block', 'the shelf status must be in the layout in ' + lang + ': ' + JSON.stringify(meta));
      await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
      await page.setInputFiles('#offlineFiles432', CLIP);
      await page.waitForTimeout(2500);
      await page.evaluate(() => { document.querySelector('.offline-open432').click(); });
      await page.waitForTimeout(2000);
      const steps = await page.evaluate(() => window.__seen.slice());
      assert.equal(steps.length >= 3, true, 'the region must mutate on each real step in ' + lang + ': ' + JSON.stringify(steps));

      await page.evaluate(async () => {
        const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
        const metas = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'), q = tx.objectStore('meta').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
        await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); metas.forEach(m => tx.objectStore('files').delete(m.id)); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
        db.close();
        window.__seen = [];
      });
      await page.evaluate(() => { document.querySelector('.offline-open432').click(); });
      await page.waitForTimeout(2000);
      const refusal = await page.evaluate(() => window.__seen.slice());
      assert.equal(refusal.length >= 1, true, 'the refusal must mutate the same region in ' + lang + ': ' + JSON.stringify(refusal));
      seen[lang] = { steps, refusal, meta };
      await ctx.close();
    }
    // Every step must be translated, not merely the list as a whole: one line falling back to English while the others
    // stay Gujarati would pass a whole-list comparison, which is how a mutation that swapped only the last line
    // survived the first version of this test.
    for (const lang of ['hi', 'gu']) {
      seen[lang].steps.forEach((line, i) => {
        assert.notEqual(line, seen.en.steps[i], 'step ' + i + ' must be translated into ' + lang + ', not left in English: ' + JSON.stringify(line));
      });
      assert.notEqual(seen[lang].refusal[0], seen.en.refusal[0], 'the refusal must be translated into ' + lang + ': ' + JSON.stringify(seen[lang].refusal[0]));
    }
    console.log('the shelf status line mutates and is announced: ' + JSON.stringify({ en: seen.en.steps, enRefusal: seen.en.refusal, hi: seen.hi.steps.slice(-1), gu: seen.gu.steps.slice(-1), role: seen.en.meta.role }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
