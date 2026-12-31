// Run with: node tests/round10103-a-queued-row-offline-refuses-with-the-apps-own-sentence.browser.cjs
//
// Worker 14, round 10103. What a saved playlist row says while offline, and whether it can do what it claims.
//
// Measured: the rows themselves claim nothing about the network - the library row's chips are Remove, the lock, Play
// next, the star and the rename pencil, and the "Up next" row is a plain button. The offline limitation is stated once,
// by the banner at the top: "YouTube, streaming links and online downloads need a connection." Tapping a queued row
// while offline then refuses in the app's own words - "You're offline. Playing videos needs internet - everything works
// again when you're back online." in the player's error slot - and sets no video source at all, so nothing pretends to
// play. That is the honest pair: the limitation is said before the tap and repeated at the tap.
//
// The guard, shown able to fail: take the offline check out of the loadVideo wrapper (if (navigator.onLine === false)
// -> if (false)) and the tap no longer answers with that sentence, so assertion 3 fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const OFFLINE_LINE = "You're offline. Playing videos needs internet - everything works again when you're back online.";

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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10103-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'aaaaaaaaaaa', title: 'Queued one' }, { id: 'bbbbbbbbbbb', title: 'Queued two' }],
        favs: [{ id: 'ccccccccccc', title: 'Saved one' }], later: [], hist: [],
      }));
    } catch (e) {}
  });
  const page = await context.newPage();
  const state = () => page.evaluate(() => {
    const ban = document.getElementById('offlineBanner');
    const pe = document.getElementById('playerError');
    return {
      banner: ban && ban.offsetParent !== null ? ban.textContent.trim() : '(hidden)',
      upNextRows: Array.from(document.querySelectorAll('button.uq3-item')).map(b => b.textContent.trim()),
      libraryRows: Array.from(document.querySelectorAll('li.lib-item')).map(li => li.textContent.replace(/\s+/g, ' ').trim()),
      playerError: pe && !pe.hidden ? pe.textContent.trim() : '(none)',
      videoSources: Array.from(document.querySelectorAll('video')).filter(v => v.currentSrc).map(v => v.currentSrc.slice(0, 30)),
    };
  });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    const booted = await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 }).then(() => true).catch(() => false);
    assert.equal(booted, true, 'the app must open with the network cut');
    await page.waitForTimeout(1500);

    const before = await state();
    assert.equal(before.upNextRows.includes('Queued one'), true, 'the queued row must be listed offline: ' + JSON.stringify(before.upNextRows));
    assert.match(before.banner, /YouTube, streaming links and online downloads need a connection/, 'the banner must name the limitation before any tap: ' + JSON.stringify(before.banner));
    assert.equal(before.playerError, '(none)', 'nothing may be refused before the tap: ' + JSON.stringify(before.playerError));

    await page.click('button.uq3-item');
    await page.waitForTimeout(2500);
    const after = await state();
    assert.equal(after.playerError, OFFLINE_LINE, 'the tap must refuse in the app\'s own offline sentence: ' + JSON.stringify(after.playerError));
    assert.equal(after.videoSources.length, 0, 'no video source may be set for a row that cannot play: ' + JSON.stringify(after.videoSources));

    console.log('a queued row offline refuses with the app\'s own sentence: ' + JSON.stringify({ banner: before.banner.slice(0, 80), upNext: before.upNextRows, refused: after.playerError, sources: after.videoSources.length }));
  } finally {
    await context.close(); await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
