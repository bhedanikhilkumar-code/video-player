// Run with: node tests/round11285-a-small-offline-copy-names-its-own-size.browser.cjs
//
// Worker 14, round 11285. The shelf's count line already names a real size through the app's own helper (round 10508),
// and round 9485 put that helper there because one card was showing two shapes for one kind of number. The size column
// under the count line never got the same treatment: it is still `(row.size/1048576).toFixed(1) + ' MB'`, so a copy
// under about 50 KB reads "0.0 MB" - a saved file that looks like nothing, on the card whose whole job is to say what is
// saved, while the line above it names the same bytes in KB.
//
// Measured here with real files chosen through the card's own file input: a 40 KB copy and a 2.5 MB copy. The count
// line and the row under it must name the same number in the same shape.
//
// The guards, shown able to fail, by name, both measured: put the row back on the megabytes-only line and assertion B
// fails with "0.0 MB" for the 40 KB copy while the count line says 40 KB; name every row in KB and assertion C fails,
// because the 2.5 MB copy then reads "2560 KB" - the fix must not trade one shape for another.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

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

const shelf = (page) => page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('#offlineRows432 article.offline-row432')).map((a) => ({
    name: a.querySelector('strong') ? a.querySelector('strong').textContent.trim() : null,
    size: a.querySelector('p.hint') ? a.querySelector('p.hint').textContent.trim() : null,
  }));
  const count = document.getElementById('offlineCount432');
  const status = document.getElementById('offlineStatus432');
  return { rows, count: count ? count.textContent.trim() : null, status: status ? status.textContent.trim() : null };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11285-'));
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
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.waitForTimeout(500);

    const small = path.join(tmp, 'voice note.mp4'), big = path.join(tmp, 'clip.mp4');
    fs.writeFileSync(small, Buffer.alloc(40960, 7));
    fs.writeFileSync(big, Buffer.alloc(2621440, 9));

    // A: one small copy through the card's own input. The row appears when the save finishes, so that is the wait.
    await page.setInputFiles('#offlineFiles432', small);
    await page.waitForFunction(() => document.querySelectorAll('#offlineRows432 article.offline-row432').length === 1, null, { timeout: 30000, polling: 100 });
    const a = await shelf(page);
    assert.equal(a.rows.length, 1, 'the 40 KB copy must be a row on the shelf: ' + JSON.stringify(a));
    // B: the row must name the size the count line names, not 0.0 MB.
    assert.notEqual(a.rows[0].size, '0.0 MB', 'a 40 KB copy must not be listed as 0.0 MB: ' + JSON.stringify(a));
    assert.equal(a.rows[0].size, '40 KB', 'the row must name the size in KB, the shape the count line uses: ' + JSON.stringify(a));
    assert.match(a.count, /40 KB/, 'the count line names the same 40 KB: ' + JSON.stringify(a));

    // C: a bigger copy keeps the megabytes shape, so the fix is not "always KB".
    await page.setInputFiles('#offlineFiles432', big);
    await page.waitForFunction(() => document.querySelectorAll('#offlineRows432 article.offline-row432').length === 2, null, { timeout: 30000, polling: 100 });
    const b = await shelf(page);
    const bigRow = b.rows.filter((r) => r.name === 'clip.mp4')[0];
    assert.ok(bigRow, 'the 2.5 MB copy must be a row on the shelf: ' + JSON.stringify(b));
    assert.equal(bigRow.size, '2.5 MB', 'a 2.5 MB copy must still read 2.5 MB: ' + JSON.stringify(b));
    const smallRow = b.rows.filter((r) => r.name === 'voice note.mp4')[0];
    assert.equal(smallRow && smallRow.size, '40 KB', 'the small copy keeps its own size beside it: ' + JSON.stringify(b));
    console.log('a small offline copy names its own size: ' + JSON.stringify({ small: a.rows[0].size, count: a.count, big: bigRow.size }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
