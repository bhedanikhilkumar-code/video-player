// Run with: node tests/round10508-the-shelf-count-names-a-real-size-and-twenty-is-the-limit.browser.cjs
//
// Worker 14, round 10508. The shelf's own intro sentence promises "Up to 20 files, 100 MB each and 250 MB total", and
// the count line under it is the sentence a person reads to know what they are carrying. Measured here in English:
// twenty copies saved in one pick and what the count line says about them; a twenty-first file, which must be refused
// with a sentence that says it was not saved and why; and a shelf holding one 3 MB copy, whose count must read in
// megabytes. 10504 and 10506 measured what removal says, 10505 the door, 10102 that a saved copy plays; the count line
// and the shelf's own limit had never been driven.
//
// Measured before the fix: twenty clips of about 6 KB read "Offline files: 20 · 0.0 MB of 250 MB" - the same
// megabytes-only rounding round 10506 fixed in the clear-all ask, in a line that stays on the page rather than a
// confirm. The twenty-first file was refused correctly.
//
// The guards, shown able to fail, by name, all measured: put the megabytes-only rounding back in the count line and
// assertion B fails with "0.0 MB" for a shelf holding kilobytes; raise the shelf's own cap (old.length >= 20 to
// old.length >= 21) and the twenty-first file is accepted, so the not-saved assertion fails with "Saved: 1"; and answer the
// twenty-first file with the generic "within the shelf limits" instead of naming the cap (round 14117) and the refusal
// assertion fails with the sentence it actually got.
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

const shelf = (page) => page.evaluate(() => ({
  status: document.getElementById('offlineStatus432').textContent.trim(),
  count: document.getElementById('offlineCount432').textContent.trim(),
  rows: document.querySelectorAll('#offlineRows432 article').length,
  clearAll: !document.getElementById('offlineClearAll8129').hidden,
}));

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10508-'));
  // Twenty small clips with distinct names, plus the twenty-first.
  const clips = [];
  for (let i = 1; i <= 21; i++) {
    const p = path.join(tmp, 'clip' + String(i).padStart(2, '0') + '.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=32x32:rate=5', '-t', '0.4', '-pix_fmt', 'yuv420p', p], { stdio: 'ignore' });
    clips.push(p);
  }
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

    // Twenty in one pick: the shelf must take every one of them.
    await page.setInputFiles('#offlineFiles432', clips.slice(0, 20));
    await page.waitForFunction(() => {
      const s = document.getElementById('offlineStatus432').textContent;
      return /Saved: \d+/.test(s);
    }, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const full = await shelf(page);
    assert.equal(full.rows, 20, 'twenty copies must be on the shelf: ' + JSON.stringify(full));
    assert.equal(full.status.startsWith('Saved: 20.'), true, 'the shelf must report all twenty saved: ' + JSON.stringify(full.status));
    assert.equal(full.count.includes('20'), true, 'the count line must name twenty files: ' + JSON.stringify(full.count));
    // B: the count must not round a shelf of kilobytes away to nothing, and must say KB.
    assert.equal(full.count.includes('0.0 MB'), false, 'a shelf of kilobytes must not be described as 0.0 MB: ' + JSON.stringify(full.count));
    assert.equal(/\d+(\.\d+)? KB/.test(full.count), true, 'a shelf of kilobytes must be named in KB: ' + JSON.stringify(full.count));
    assert.equal(full.clearAll, true, 'with twenty copies the clear-all control must be offered: ' + JSON.stringify(full));

    // The twenty-first: refused, with a sentence that says it was not saved and why, and nothing added.
    await page.setInputFiles('#offlineFiles432', [clips[20]]);
    await page.waitForFunction(() => /Saved: \d+/.test(document.getElementById('offlineStatus432').textContent) && !document.getElementById('offlineStatus432').textContent.startsWith('Saved: 20.'), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const refused = await shelf(page);
    assert.equal(refused.status.startsWith('Saved: 0. Already saved: 0. Not saved: 1.'), true, 'the twenty-first file must be reported as not saved: ' + JSON.stringify(refused.status));
    // Round 14117 (downloader): the refusal must say why the file was not saved, and since round 13732 the way it says that is
    // to name the limit it refused for - the file count here - rather than the generic "within the shelf limits". This guard pinned
    // that phrase, so it went red on main for a sentence that had been made better on purpose. It reads the cap off the shelf's own
    // intro line now, so the number in the refusal and the number the shelf promises move together.
    const cap = await page.evaluate(() => {
      const m = (document.getElementById('offlineShelf432').textContent || '').match(/Up to (\d+) files/);
      return m ? m[1] : '';
    });
    assert.equal(cap !== '', true, 'the shelf must declare its own file cap: ' + JSON.stringify(await shelf(page)));
    assert.equal(refused.status.includes('holds ' + cap + ' files at most'), true,
      'the refusal must name the file cap it refused for (the shelf declares ' + cap + '): ' + JSON.stringify(refused.status));
    assert.equal(refused.status.includes('Originals are unchanged'), true, 'the refusal must say the original file was not touched: ' + JSON.stringify(refused.status));
    assert.equal(refused.rows, 20, 'the refusal must not add a row: ' + JSON.stringify(refused));
    assert.equal(refused.count.includes('20'), true, 'the count line must still say twenty: ' + JSON.stringify(refused.count));
    // C: a shelf that really does hold megabytes still reads in megabytes.
    // A fresh context, not a second page: the shelf lives in this origin's IndexedDB, so a second page would find the
    // twenty copies already there and refuse the big file.
    const ctx2 = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx2.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    const big = await ctx2.newPage();
    await big.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await big.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await big.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    const bigFile = path.join(tmp, 'big.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=640x480:r=15,noise=alls=100:allf=t', '-t', '3', '-pix_fmt', 'yuv420p', '-b:v', '6000k', bigFile], { stdio: 'ignore' });
    await big.setInputFiles('#offlineFiles432', [bigFile]);
    await big.waitForFunction(() => /Saved: 1/.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await big.waitForTimeout(1200);
    const bigShelf = await shelf(big);
    assert.equal(/\d+(\.\d+)? MB/.test(bigShelf.count), true, 'a shelf of megabytes must be named in MB: ' + JSON.stringify(bigShelf.count));
    assert.equal(bigShelf.count.includes('0.0 MB'), false, 'a 3 MB shelf must not read as 0.0 MB: ' + JSON.stringify(bigShelf.count));
    console.log('the shelf count names a real size and twenty is the limit: ' + JSON.stringify({ full: full.status, count: full.count, refused: refused.status, bigCount: bigShelf.count }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
