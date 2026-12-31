// Run with: node tests/round11234-a-one-file-bundle-review-says-one-file.browser.cjs
//
// Worker 14, round 11234. The bundle restore's review line says "Bundle verified: 1 files, 3.0 MB" for a single-file
// bundle - the count is right and the grammar is not. It is a small thing, but it is the sentence a person reads before
// agreeing to put files back on a device, in the one place the app counts something a person carries.
//
// The app already has the way to say this: __vpCountLine picks a singular or plural sentence and translates the one it
// picked (round 10506 used it for the clear-all ask). This round gives the review line its singular, composed from the
// app's own words - the plural's "फ़ाइलें / ફાઇલો" becoming "फ़ाइल / ફાઇલ", which the app already uses in "मूल फ़ाइल फिर
// सेव करें" and "મૂળ ફાઇલ ફરી સાચવો".
//
// Measured here end to end, on a real https origin: the app's own export makes a one-file bundle and a three-file bundle,
// a second empty context imports each, and the review line is read. Before the fix the one-file review reads
// "Bundle verified: 1 files, ...".
//
// The guard, shown able to fail, by name: pass the plural key as the singular too (so __vpCountLine always picks the
// plural) and assertion A fails with "1 files".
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

const review = (page) => page.evaluate(() => document.getElementById('offlineBundleImportStatus437').textContent.trim());

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11234-'));
  const clips = [];
  for (let i = 1; i <= 3; i++) {
    const p = path.join(tmp, 'c' + i + '.mp4');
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
  const open = async (lang) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true });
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
    return { ctx, page };
  };
  const carry = async (files, name) => {
    const { ctx, page } = await open('en');
    await page.setInputFiles('#offlineFiles432', files);
    await page.waitForFunction((n) => document.querySelectorAll('#offlineRows432 article').length === n, files.length, { timeout: 60000 });
    await page.waitForTimeout(800);
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      page.evaluate(() => document.getElementById('offlineBundleExport437').click()),
    ]);
    const out = path.join(tmp, name);
    await download.saveAs(out);
    await ctx.close();
    return out;
  };
  const importReview = async (bundle, lang) => {
    const { ctx, page } = await open(lang);
    await page.setInputFiles('#offlineBundleFile437', [bundle]);
    // The review line is translated, so wait for the state rather than for English words: the restore button only
    // appears once a bundle has been verified and a draft exists.
    await page.waitForFunction(() => { const b = document.getElementById('offlineBundleRestore437'); return b && !b.hidden; }, null, { timeout: 60000 });
    const text = await review(page);
    await ctx.close();
    return text;
  };
  try {
    const one = await carry([clips[0]], 'one.vpoffline');
    const three = await carry(clips, 'three.vpoffline');

    // A: one file is one file.
    const oneEn = await importReview(one, 'en');
    assert.equal(oneEn.startsWith('Bundle verified: 1 file,'), true, 'a one-file bundle must say "1 file": ' + JSON.stringify(oneEn));
    // B: and a bundle of three still says three files.
    const threeEn = await importReview(three, 'en');
    assert.equal(threeEn.startsWith('Bundle verified: 3 files,'), true, 'a three-file bundle must say "3 files": ' + JSON.stringify(threeEn));
    // C: the singular is translated too, not the English one with a Hindi tail.
    const oneHi = await importReview(one, 'hi');
    const oneGu = await importReview(one, 'gu');
    assert.equal(oneHi.includes(' 1 फ़ाइल,'), true, 'the Hindi singular must be one file, not one files: ' + JSON.stringify(oneHi));
    assert.equal(oneGu.includes(' 1 ફાઇલ,'), true, 'the Gujarati singular must be one file, not one files: ' + JSON.stringify(oneGu));
    assert.equal(oneHi.includes('फ़ाइलें'), false, 'the Hindi singular must not use the plural word: ' + JSON.stringify(oneHi));
    assert.equal(oneGu.includes('ફાઇલો'), false, 'the Gujarati singular must not use the plural word: ' + JSON.stringify(oneGu));
    console.log('a one-file bundle review says one file: ' + JSON.stringify({ oneEn, threeEn, oneHi, oneGu }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
