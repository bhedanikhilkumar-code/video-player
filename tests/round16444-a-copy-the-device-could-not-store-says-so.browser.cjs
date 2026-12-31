// Round 16444 (w14): a copy this device could not store says so, instead of blaming the shelf's limits.
//
// Worker 14. Measured on the base: with the shelf's IndexedDB write refusing (QuotaExceededError - the device is full),
// a 2 MB file that is inside every limit (100 MB each, 250 MB total, 20 files) was answered with "Choose audio or video
// files within the shelf limits." save() names the limit that stopped it for each of the three limits, but a failed write
// has no limit to name, so the status line fell back to the limits sentence and told the person their file was the wrong
// size when the device had no room. The control is the same file saved with storage working: it saves, which is what
// proves the file was inside the limits and the sentence was a wrong cause.
//
// Run with: node tests/round16444-a-copy-the-device-could-not-store-says-so.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const STOREF = 'This device could not store the copy.';
const LIMITS = 'within the shelf limits';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

// The shelf's own store is vp-offline-media432.v1/'files'. Only that put is made to fail, so the rest of the app keeps
// working and the case exercises the shelf's write path rather than a dead page.
async function measure(browser, origin, full) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  if (full) {
    await ctx.addInitScript(() => {
      const orig = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function () {
        let shelf = false;
        try {
          const db = this.transaction && this.transaction.db;
          shelf = this.name === 'files' && !!db && db.name === 'vp-offline-media432.v1';
        } catch (e) {}
        if (shelf) throw new DOMException('the device is full', 'QuotaExceededError');
        return orig.apply(this, arguments);
      };
    });
  }
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
  await p.setInputFiles('#offlineFiles432', [{ name: 'two.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2 * 1024 * 1024, 5) }]);
  await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved:/.test((s.textContent || '').trim()); }, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const out = await p.evaluate(() => ({
    status: ((document.getElementById('offlineStatus432') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    count: ((document.getElementById('offlineCount432') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    rows: document.querySelectorAll('#offlineRows432 .offline-row432').length,
    own: window.__vpShelfBytes432 || 0,
  }));
  await ctx.close();
  return out;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-storefail-'));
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
  try {
    // (a) the device cannot store the copy: the line names the storage failure, not a limit the file is inside
    const full = await measure(browser, origin, true);
    assert.ok(full.status.indexOf(STOREF) >= 0,
      '(a) a copy the device could not store says so: ' + JSON.stringify(full));
    assert.ok(full.status.indexOf(LIMITS) < 0,
      '(a) and it does not blame the shelf limits, which this 2 MB file is inside: ' + JSON.stringify(full));
    assert.ok(full.rows === 0 && full.own === 0 && full.count === '',
      '(a) and nothing is claimed as saved: no row, no total, no count line: ' + JSON.stringify(full));
    console.log('(a) PASS - ' + full.status);

    // (b) control: the same file with storage working saves - the file was inside the limits all along
    const ok = await measure(browser, origin, false);
    assert.ok(/^Saved: 1\./.test(ok.status), '(b) the same 2 MB file saves when the device has room: ' + JSON.stringify(ok));
    assert.ok(ok.rows === 1 && ok.own >= 2000000, '(b) and the shelf holds it: ' + JSON.stringify(ok));
    assert.ok(ok.status.indexOf(STOREF) < 0, '(b) and no storage failure is claimed: ' + JSON.stringify(ok));
    console.log('(b) PASS - ' + ok.status + ' | ' + ok.count);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
