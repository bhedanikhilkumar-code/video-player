// Run with: node tests/round-pending-the-count-line-counts-the-copy-that-works.browser.cjs
//
// Worker 14, round 12521. The shelf's count line is the number the person reads. 11243 fixed it for the case where every
// copy's bytes are gone - a shelf of twenty broken rows must read zero and must not hold the room hostage. The case in
// between has never been measured: one broken row beside one that works. That is the ordinary state after a browser cleans
// part of a site's storage, and it is the state where a stale count would show, because the shelf has rows either way.
//
// Measured on a real https origin with a real worker: two different files are saved, one copy's stored blob is removed the
// way a browser cleaning storage leaves it (its meta row stays), the page is reloaded, and the count line, both rows'
// health lines and the store are read.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
// Round w13c, from main: these were two files in /tmp, so on a clean box this guard died on ENOENT /tmp/clip.webm - and
// because it names a file every bundle round touches, it stopped every bundle round that sampled it. The guard carries its
// own two clips now, written into a directory of its own: a fixture that lives in the machine is a fixture nobody has.
const CLIP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round12521-clips-'));
const CLIP_ONE = path.join(CLIP_DIR, 'clip.webm');
const CLIP_TWO = path.join(CLIP_DIR, 'clip2.webm');
// A 0.2 s black frame and a 0.3 s white frame, VP8 in WebM, 16x16: small enough to carry, real enough to store and reload.
fs.writeFileSync(CLIP_ONE, Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJGEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggElTbuMU6uEHFO7a1OsggIw7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjIuMTIuMTAzV0GNTGF2ZjYyLjEyLjEwM0SJiEBpAAAAAAAAFlSua8iuAQAAAAAAAD/XgQFzxYhwKBVIS8my3pyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAJiWgDgkLCBELqBEJqBAlWwhFW5gQESVMNn/HNzoGPAgGfImkWjh0VOQ09ERVJEh41MYXZmNjIuMTIuMTAzc3PWY8CLY8WIcCgVSEvJst5nyKFFo4dFTkNPREVSRIeUTGF2YzYyLjI4LjEwMyBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAwLjIwMDAwMDAwMAAfQ7Z1QITngQCjo4EAAIAQAgCdASoQABAAAEcIhYWIhYSIAgIADA1gAP7/q1CAo5WBACgAsQEAARAQABgAGFgv9AAIAACjlYEAUACxAQABEBAAGAAYWC/0AAgAAKOVgQB4ALEBAAEQEAAYABhYL/QACAAAo5WBAKAAsQEAARAQABgAGFgv9AAIAAAcU7trkbuPs4EAt4r3gQHxggGm8IED', 'base64'));
fs.writeFileSync(CLIP_TWO, Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAKLEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggElTbuMU6uEHFO7a1OsggJ17AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjIuMTIuMTAzV0GNTGF2ZjYyLjEyLjEwM0SJiEB0AAAAAAAAFlSua8iuAQAAAAAAAD/XgQFzxYgI4ycr1OWatpyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAJiWgDgkLCBELqBEJqBAlWwhFW5gQESVMNn/HNzoGPAgGfImkWjh0VOQ09ERVJEh41MYXZmNjIuMTIuMTAzc3PWY8CLY8WICOMnK9TlmrZnyKFFo4dFTkNPREVSRIeUTGF2YzYyLjI4LjEwMyBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAwLjMyMDAwMDAwMAAfQ7Z1QMnngQCjo4EAAIAQAgCdASoQABAAAEcIhYWIhYSIAgIADA1gAP7/o94Ao5WBACgAsQEAARAQABgAGFgv9AAIAACjlYEAUACxAQABEBAAGAAYWC/0AAgAAKOVgQB4ALEBAAEQEAAYABhYL/QACAAAo5WBAKAAsQEAARAQABgAGFgv9AAIAACjlYEAyACxAQABEBAAGAAYWC/0AAgAAKOVgQDwALEBAAEQEAAYABhYL/QACAAAo5WBARgAsQEAARAQFGAAYWC/0AAgAAAcU7trkbuPs4EAt4r3gQHxggGm8IED', 'base64'));
const ONE = fs.readFileSync(CLIP_ONE);
const TWO = fs.readFileSync(CLIP_TWO);

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (name === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(ONE); }
  if (name === '/clip2.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(TWO); }
  try {
    const b = fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

// Drop the stored bytes of one copy by name; its meta row stays, the way a browser clean-up leaves it.
function dropBytesOf(name) {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], 'readwrite');
      const meta = tx.objectStore('meta').getAll();
      const files = tx.objectStore('files');
      let dropped = 0;
      meta.onsuccess = () => {
        for (const m of meta.result || []) {
          if (m.name === name) { files.delete(m.id); dropped++; }
        }
      };
      tx.oncomplete = () => { resolve({ dropped }); d.close(); };
      tx.onerror = tx.onabort = () => { resolve({ error: 'tx' }); d.close(); };
    };
  });
}

function shelfStores() {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], 'readonly');
      const meta = tx.objectStore('meta').getAll();
      const all = tx.objectStore('files').getAll();
      tx.oncomplete = () => {
        const blobs = all.result || [];
        resolve({ meta: (meta.result || []).length, files: blobs.length, bytes: blobs.reduce((n, b) => n + (b && b.size ? b.size : 0), 0) });
        d.close();
      };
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
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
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
    await page.waitForFunction(() => !!document.getElementById('offlineShelf432'), null, { timeout: 30000, polling: 100 });
    /* Round 17452 (w3-storage): the shelf card is mounted a beat after __vpMainOk325, so the guard's own open landed on
       null and the shelf never painted - measured on the tip: right after the flag the card is absent, and with a two
       second wait it is there and the shelf lists both rows with an honest count. The card is waited for, then opened. */
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });

    await page.setInputFiles('#offlineFiles432', [CLIP_ONE, CLIP_TWO]);
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 2, null, { timeout: 60000, polling: 200 });
    const both = { count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent), stores: await page.evaluate(shelfStores) };
    assert.equal(both.stores.files, 2, 'two copies must be stored before the measurement: ' + JSON.stringify(both));

    // One copy's bytes go missing underneath its row.
    const dropped = await page.evaluate(dropBytesOf, 'clip.webm');
    assert.equal(dropped.dropped, 1, 'the measurement must remove one copy\'s bytes: ' + JSON.stringify(dropped));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForFunction(() => !!document.getElementById('offlineShelf432'), null, { timeout: 30000, polling: 100 });
    /* Round 17452 (w3-storage): the shelf card is mounted a beat after __vpMainOk325, so the guard's own open landed on
       null and the shelf never painted - measured on the tip: right after the flag the card is absent, and with a two
       second wait it is there and the shelf lists both rows with an honest count. The card is waited for, then opened. */
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 2, null, { timeout: 30000, polling: 200 });

    const after = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.offline-row432')].map((row) => {
        const health = row.querySelector('.offline-health437');
        const r = health ? health.getBoundingClientRect() : null;
        return { text: (row.textContent || '').slice(0, 30), healthHidden: health ? health.hidden : null, healthH: r ? Math.round(r.height) : null };
      });
      return { count: (document.getElementById('offlineCount432') || {}).textContent, rows };
    });
    after.stores = await page.evaluate(shelfStores);

    assert.equal(after.stores.meta, 2, 'both rows must still be listed: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.files, 1, 'one copy\'s bytes must be gone: ' + JSON.stringify(after.stores));
    assert.equal(after.rows.filter((r) => r.healthHidden === false).length, 1, 'exactly one row must say its copy is broken: ' + JSON.stringify(after.rows));
    // The count line must count the copy that works: one file, the size of the copy whose bytes are still there.
    const working = after.stores.bytes;
    assert.ok(new RegExp('^Offline files: 1 · ').test(after.count || ''), 'the count line must count the one copy that works: ' + JSON.stringify({ count: after.count, working, stores: after.stores }));
    console.log('the count line counts the copy that works: ' + JSON.stringify({ both, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
