// Run with: node tests/round10509-a-restored-bundle-names-a-real-size.browser.cjs
//
// Worker 14, round 10509. The bundle panel promises a person can "Save all shelf copies in one .vpoffline file for
// another device", and the restore half answers "Bundle verified: {n} files, {size} MB. Review below, then restore when
// ready." That sentence is the review: it is what a person reads before agreeing to put files back on a device. It
// rounded the size to megabytes with one decimal, so a bundle of small clips said 0.0 MB - the same rounding rounds
// 10506 and 10508 fixed, on a third surface.
//
// Measured here end to end, on a real https origin: the app's own export produces the bundle, a second, empty browser
// context imports it, and the review line is read before anything is restored. Nothing is hand-built: the bytes come
// from the app's export, so the test drives the same file a person would carry to another device.
//
// Measured before the fix: three clips of about 2 KB read "Bundle verified: 3 files, 0.0 MB. Review below, then restore
// when ready."
//
// The guards, shown able to fail, by name: put the megabytes-only rounding back in the review line and assertion A
// fails with "0.0 MB" for a bundle of kilobytes.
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
  review: document.getElementById('offlineBundleImportStatus437').textContent.trim(),
}));

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10509-'));
  const tiny = [];
  for (let i = 1; i <= 3; i++) {
    const p = path.join(tmp, 'clip' + i + '.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=32x32:rate=5', '-t', '0.4', '-pix_fmt', 'yuv420p', p], { stdio: 'ignore' });
    tiny.push(p);
  }
  const bigFile = path.join(tmp, 'big.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=640x480:r=15,noise=alls=100:allf=t', '-t', '3', '-pix_fmt', 'yuv420p', '-b:v', '6000k', bigFile], { stdio: 'ignore' });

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
  const open = async () => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    const page = await ctx.newPage();
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    return { ctx, page };
  };
  const carry = async (files, name) => {
    const { ctx, page } = await open();
    await page.setInputFiles('#offlineFiles432', files);
    await page.waitForFunction((n) => new RegExp('Saved: ' + n + '\\.').test(document.getElementById('offlineStatus432').textContent), files.length, { timeout: 60000 });
    await page.waitForTimeout(800);
    // The button sits far down the page inside the shelf's own panels; a JS click is what the page's own handler sees,
    // and the download event still fires for it.
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      page.evaluate(() => document.getElementById('offlineBundleExport437').click()),
    ]);
    const out = path.join(tmp, name);
    await download.saveAs(out);
    assert.equal(fs.existsSync(out) && fs.statSync(out).size > 0, true, 'the export must produce a bundle file');
    await ctx.close();
    return out;
  };
  try {
    // A: a bundle of small clips, carried to an empty device.
    const smallBundle = await carry(tiny, 'small.vpoffline');
    const b1 = await open();
    await b1.page.setInputFiles('#offlineBundleFile437', [smallBundle]);
    await b1.page.waitForFunction(() => /^Bundle verified|invalid|damaged/.test(document.getElementById('offlineBundleImportStatus437').textContent.trim()), null, { timeout: 60000 });
    const reviewSmall = (await shelf(b1.page)).review;
    assert.equal(reviewSmall.startsWith('Bundle verified: 3 files,'), true, 'the review must name three files: ' + JSON.stringify(reviewSmall));
    assert.equal(reviewSmall.includes('0.0 MB'), false, 'a bundle of kilobytes must not be described as 0.0 MB: ' + JSON.stringify(reviewSmall));
    assert.equal(/\d+(\.\d+)? KB/.test(reviewSmall), true, 'a bundle of kilobytes must be named in KB: ' + JSON.stringify(reviewSmall));
    // And the review is true: restoring really does put the three copies back.
    await b1.page.evaluate(() => document.getElementById('offlineBundleRestore437').click());
    await b1.page.waitForFunction(() => document.querySelectorAll('#offlineRows432 article').length === 3, null, { timeout: 60000 });
    const restored = await shelf(b1.page);
    assert.equal(restored.rows, 3, 'the restore must put three copies on the shelf: ' + JSON.stringify(restored));
    await b1.ctx.close();

    // B: a bundle that really holds megabytes still reads in megabytes.
    const bigBundle = await carry([bigFile], 'big.vpoffline');
    const b2 = await open();
    await b2.page.setInputFiles('#offlineBundleFile437', [bigBundle]);
    await b2.page.waitForFunction(() => /^Bundle verified|invalid|damaged/.test(document.getElementById('offlineBundleImportStatus437').textContent.trim()), null, { timeout: 60000 });
    const reviewBig = (await shelf(b2.page)).review;
    assert.equal(/\d+(\.\d+)? MB/.test(reviewBig), true, 'a bundle of megabytes must be named in MB: ' + JSON.stringify(reviewBig));
    assert.equal(reviewBig.includes('0.0 MB'), false, 'a 3 MB bundle must not read as 0.0 MB: ' + JSON.stringify(reviewBig));
    await b2.ctx.close();
    console.log('a restored bundle names a real size: ' + JSON.stringify({ reviewSmall, restoredRows: restored.rows, reviewBig }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
