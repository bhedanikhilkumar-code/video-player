// Run with: node tests/round10102-a-saved-offline-copy-plays-without-the-network.browser.cjs
//
// Worker 14, round 10102. The offline banner promises, in its own words, "Device files and saved offline copies can
// play without internet." The loadVideo wrapper refuses any video load with "You're offline. Playing videos needs
// internet - everything works again when you're back online." whenever navigator.onLine is false. If a saved copy went
// through that wrapper the app would be contradicting itself in two of its own sentences.
//
// Measured here, in one run on a real https origin with a real worker: a device file saved to the Offline file shelf
// while online; the app cold-opened with the network cut; the shelf row still there; "Open offline copy" pressed; the
// copy plays to the end of the clip with no player error.
//
// What distinguishes the two paths: the shelf does not go through loadVideo. It builds a File from the IndexedDB blob
// and hands it to window.vpOpenFiles, the same local-file door the device picker uses, and that door has no offline
// guard - which is why the banner's promise holds.
//
// The guard, shown able to fail: make window.vpOpenFiles refuse when navigator.onLine is false (one line at the top of
// it in app-3) and the shelf answers "That offline copy could not be opened. Save the original file again." instead,
// so assertion 3 fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const CLIP = '/tmp/t.mp4';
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

(async () => {
  if (!fs.existsSync(CLIP)) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10', '-t', '1', '-pix_fmt', 'yuv420p', CLIP], { stdio: 'ignore' });
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10102-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await context.newPage();

  const shelf = () => page.evaluate(() => {
    const rows = document.querySelectorAll('#offlineRows432 article');
    const st = document.getElementById('offlineStatus432');
    const pe = document.getElementById('playerError');
    const ban = document.getElementById('offlineBanner');
    const shown = (el) => { if (!el) return null; const cs = getComputedStyle(el); return (cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null) ? el.textContent.trim() : '(hidden)'; };
    return {
      rows: rows.length,
      count: (document.getElementById('offlineCount432') || {}).textContent || null,
      status: st ? st.textContent.trim() : null,
      playerError: pe && !pe.hidden ? pe.textContent.trim() : '(none)',
      banner: shown(ban),
    };
  });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    // Save a device file to the shelf while the network is up.
    // The shelf is built by the app, not written in the page, so it is waited for rather than assumed: this line read
    // null on main on 2027-01-01 (round 17498 waits for it) and threw "Cannot set properties of null (setting 'open')".
    await page.waitForFunction(() => !!document.getElementById('offlineShelf432'), null, { timeout: 20000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.setInputFiles('#offlineFiles432', CLIP);
    await page.waitForTimeout(2500);
    const saved = await shelf();
    assert.equal(saved.rows, 1, 'the shelf must hold the copy that was just saved: ' + JSON.stringify(saved));
    assert.match(String(saved.status), /^Saved: 1\./, 'the shelf must say it saved one file: ' + JSON.stringify(saved));

    // Cold open with the network cut: the app, the shelf and its row all come from the device.
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    const booted = await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 }).then(() => true).catch(() => false);
    assert.equal(booted, true, 'the app must open with the network cut');
    // The shelf is built by the app, not written in the page, so it is waited for rather than assumed: this line read
    // null on main on 2027-01-01 (round 17498 waits for it) and threw "Cannot set properties of null (setting 'open')".
    await page.waitForFunction(() => !!document.getElementById('offlineShelf432'), null, { timeout: 20000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.waitForTimeout(500);
    const offline = await shelf();
    assert.equal(offline.rows, 1, 'the saved copy must still be listed offline: ' + JSON.stringify(offline));
    assert.match(String(offline.banner), /saved offline copies can play without internet/, 'the banner must promise what this test measures: ' + JSON.stringify(offline.banner));

    // The promise, driven: open the copy through the shelf's own chip, offline.
    await page.click('.offline-open432');
    await page.waitForTimeout(2000);
    const opened = await shelf();
    assert.equal(opened.status, 'Opened offline copy. Press Play if playback does not start.', 'the shelf must say the copy opened: ' + JSON.stringify(opened));
    assert.equal(opened.playerError, '(none)', 'no player error may appear for a saved copy: ' + JSON.stringify(opened));

    const played = await page.evaluate(async () => {
      const v = Array.from(document.querySelectorAll('video')).filter(x => x.currentSrc)[0];
      if (!v) return { error: 'no video with a source' };
      v.muted = true;
      try { await v.play(); } catch (e) { return { error: 'play() rejected: ' + String(e).slice(0, 120) }; }
      await new Promise(r => setTimeout(r, 1200));
      return { currentTime: Math.round(v.currentTime * 100) / 100, duration: v.duration, readyState: v.readyState, src: v.currentSrc.slice(0, 20) };
    });
    assert.equal(played.error, undefined, 'the saved copy must be playable offline: ' + JSON.stringify(played));
    assert.equal(played.currentTime >= 0.9, true, 'the saved copy must actually run offline, not just load: ' + JSON.stringify(played));

    console.log('a saved offline copy plays without the network: ' + JSON.stringify({ saved: saved.status, offlineRows: offline.rows, banner: offline.banner.slice(0, 60), opened: opened.status, played }));
  } finally {
    await context.close(); await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
