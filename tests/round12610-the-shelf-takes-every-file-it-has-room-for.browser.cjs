// Run with: node tests/round-pending-the-shelf-takes-every-file-it-has-room-for.browser.cjs
//
// Worker 14, round 12610. The offline shelf card promises "Up to 20 files, 100 MB each and 250 MB total" - the shelf's
// limits. The picker had a limit of its own that the card never mentions: it took the first twenty files of a selection
// and counted the rest as "Not saved", whatever the shelf held. So a person who picks a batch that contains a file twice
// (the same name, size and modified time, which is one entry to the shelf) fills nineteen places and is told the
// twenty-first was not saved "within the shelf limits" while the count line right above reads 19 of 20. The shelf had
// room; the picker refused.
//
// Measured here with 21 chosen files - one file given twice, then nineteen others, all small and all video - and nothing
// else on the shelf. Before the repair the shelf holds 19 and the status says "Not saved: 1". After it, the shelf holds
// 20 - the count line's own number - and the status says "Not saved: 0", with "Already saved: 1" for the repeated file.
// The assertion is on the numbers the card prints, not on their words.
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

// What the card says, read off the page: the shelf's own count line, the status line and the rows it drew.
const state = () => {
  const count = document.getElementById('offlineCount432');
  const status = document.getElementById('offlineStatus432');
  const rows = document.querySelectorAll('#offlineRows432 .offline-row432');
  const nums = (text) => {
    const m = (text || '').match(/(\d+)[^\d]*$/);
    return m ? Number(m[1]) : null;
  };
  const st = (status ? status.textContent : '').replace(/\s+/g, ' ').trim();
  return {
    rows: rows.length,
    countText: (count ? count.textContent : '').replace(/\s+/g, ' ').trim(),
    countFiles: count ? Number(((count.textContent || '').match(/(\d+)/) || [])[1]) : null,
    status: st,
    saved: (st.match(/Saved: (\d+)/) || [])[1] !== undefined ? Number((st.match(/Saved: (\d+)/) || [])[1]) : null,
    same: (st.match(/Already saved: (\d+)/) || [])[1] !== undefined ? Number((st.match(/Already saved: (\d+)/) || [])[1]) : null,
    failed: (st.match(/Not saved: (\d+)/) || [])[1] !== undefined ? Number((st.match(/Not saved: (\d+)/) || [])[1]) : null,
    bundle: (document.querySelector('script[src*="app-1."]') || {}).getAttribute ? document.querySelector('script[src*="app-1."]').getAttribute('src') : null,
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-shelfroom-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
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

    // The shelf card is a <details>; open it the way a person does so its own refresh runs.
    const opened = await page.evaluate(() => {
      const card = document.getElementById('offlineShelf432');
      if (!card) return 'no shelf card';
      if (!card.open) card.open = true;
      card.dispatchEvent(new Event('toggle'));
      return 'open';
    });
    assert.equal(opened, 'open', 'the offline shelf card must be on the page: ' + opened);
    await page.waitForTimeout(400);

    // Twenty-one chosen files: one file given twice, then nineteen others. The repeated file is one entry to the shelf,
    // so the shelf can hold every distinct file here - it is exactly its twenty places.
    const chosen = await page.evaluate(() => {
      const input = document.getElementById('offlineFiles432');
      if (!input) return 'no input';
      const stamp = 1700000000000;
      const bytes = (n) => { const a = new Uint8Array(1000); for (let i = 0; i < a.length; i++) a[i] = (i + n) & 255; return a; };
      const dt = new DataTransfer();
      const a = new File([bytes(1)], 'shelf-a.webm', { type: 'video/webm', lastModified: stamp });
      dt.items.add(a);
      dt.items.add(a);
      for (let i = 1; i <= 19; i++) {
        const name = 'shelf-b' + String(i).padStart(2, '0') + '.webm';
        dt.items.add(new File([bytes(i + 1)], name, { type: 'video/webm', lastModified: stamp }));
      }
      input.files = dt.files;
      const n = input.files.length;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return n;
    });
    assert.equal(chosen, 21, 'twenty-one files must be on the picker: ' + chosen);

    // Ready when the card has stopped working: the status line names the three counts it ends with, and the rows have
    // been drawn. No English word is waited on for its own sake - the numbers are what the assertions read.
    await page.waitForFunction(() => {
      const st = (document.getElementById('offlineStatus432') || {}).textContent || '';
      return /Saved: \d+\./.test(st) && /Not saved: \d+/.test(st);
    }, null, { timeout: 60000 });
    await page.waitForTimeout(600);
    const after = await page.evaluate(state);
    // The picture the round is decided by: the card itself, its count line at the top and the status line under the rows.
    await page.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.scrollIntoView({ block: 'start' }); });
    await page.waitForTimeout(400);
    await page.locator('#offlineShelf432').screenshot({ path: '/downloads/shelf-room.png' });

    // The count line and the rows agree, so the number read below is the shelf's own.
    assert.equal(after.rows, after.countFiles, 'the rows drawn and the count line must agree: ' + JSON.stringify(after));
    assert.equal(after.countFiles, 20, 'the shelf must take every distinct file it has room for - twenty places, twenty files: ' + JSON.stringify(after));
    assert.equal(after.saved, 20, 'all twenty distinct files must be reported saved: ' + JSON.stringify(after));
    assert.equal(after.same, 1, 'the file given twice is reported once as already saved: ' + JSON.stringify(after));
    assert.equal(after.failed, 0, 'nothing may be refused while the shelf has room: ' + JSON.stringify(after));
    assert.ok(!/Choose audio or video files within the shelf limits/.test(after.status), 'and the shelf-limits hint must not be shown: ' + JSON.stringify(after));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    console.log('shelf room: ' + JSON.stringify(after));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    await new Promise(r => server.close(r));
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
