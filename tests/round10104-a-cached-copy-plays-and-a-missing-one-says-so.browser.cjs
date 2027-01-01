// Run with: node tests/round10104-a-cached-copy-plays-and-a-missing-one-says-so.browser.cjs
//
// Worker 14, round 10104. The last offline pair: a video whose file is cached against one whose file is not.
//
// Measured, with the network cut, on two copies in the Offline file shelf - one complete, one whose bytes were deleted
// from IndexedDB while its metadata stayed (the shape browser eviction leaves behind):
//   - the incomplete row says, before any tap: "Saved copy is missing or incomplete. Re-save the original file to
//     repair it."; the complete row says nothing;
//   - the incomplete copy offers no open chip at all (round 16502 disabled it), and no video source is set, so nothing
//     pretends to play;
//   - opening the complete copy answers "Opened offline copy. Press Play if playback does not start." and it plays to
//     the end of the clip.
// So the pair the banner promises is honest in both halves: the broken copy is named before the tap and refused at it,
// and the good one plays.
//
// The guard, shown able to fail: force the shelf's usable437 flag to true (the row's health line is drawn from it) and
// the incomplete row stops saying its copy is missing, so assertion 2 fails.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const MISSING_LINE = 'Saved copy is missing or incomplete. Re-save the original file to repair it.';
const REFUSED_LINE = 'That offline copy could not be opened. Save the original file again.';
const OPENED_LINE = 'Opened offline copy. Press Play if playback does not start.';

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
  const clips = ['/tmp/t.mp4', '/tmp/t2.mp4'];
  if (!fs.existsSync(clips[0])) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10', '-t', '1', '-pix_fmt', 'yuv420p', clips[0]], { stdio: 'ignore' });
  if (!fs.existsSync(clips[1])) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=48x48:rate=10', '-t', '1', '-pix_fmt', 'yuv420p', clips[1]], { stdio: 'ignore' });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10104-'));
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
  const rows = () => page.evaluate(() => Array.from(document.querySelectorAll('#offlineRows432 article')).map(a => ({
    name: a.querySelector('strong').textContent,
    health: (() => { const h = a.querySelector('.offline-health437'); return h && !h.hidden ? h.textContent.trim() : '(hidden)'; })(),
  })));
  const openRow = async (name) => {
    await page.evaluate((n) => {
      const art = Array.from(document.querySelectorAll('#offlineRows432 article')).filter(a => a.querySelector('strong').textContent === n)[0];
      art.querySelector('.offline-open432').click();
    }, name);
    await page.waitForTimeout(2500);
    return page.evaluate(() => ({
      status: document.getElementById('offlineStatus432').textContent.trim(),
      playerError: (() => { const e = document.getElementById('playerError'); return e && !e.hidden ? e.textContent.trim() : '(none)'; })(),
      sources: Array.from(document.querySelectorAll('video')).filter(v => v.currentSrc).map(v => v.currentSrc.slice(0, 20)),
    }));
  };
  const play = () => page.evaluate(async () => {
    const v = Array.from(document.querySelectorAll('video')).filter(x => x.currentSrc)[0];
    if (!v) return { error: 'no video with a source' };
    v.muted = true;
    try { await v.play(); } catch (e) { return { error: 'play() rejected: ' + String(e).slice(0, 120) }; }
    await new Promise(r => setTimeout(r, 1200));
    return { currentTime: Math.round(v.currentTime * 100) / 100, duration: v.duration, readyState: v.readyState };
  });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.setInputFiles('#offlineFiles432', clips);
    await page.waitForTimeout(3000);
    const saved = await rows();
    assert.equal(saved.length, 2, 'both copies must be on the shelf: ' + JSON.stringify(saved));

    // The shape browser eviction leaves: the metadata stays, the bytes are gone.
    const dropped = await page.evaluate(async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const metas = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'), q = tx.objectStore('meta').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      const target = metas.filter(m => m.name === 't2.mp4')[0];
      if (!target) return 'no meta row for t2.mp4';
      await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(target.id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      db.close();
      return 'deleted';
    });
    assert.equal(dropped, 'deleted', 'the test must be able to remove the copy\'s bytes: ' + dropped);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    const booted = await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 }).then(() => true).catch(() => false);
    assert.equal(booted, true, 'the app must open with the network cut');
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.waitForTimeout(800);

    const offline = await rows();
    const broken = offline.filter(r => r.name === 't2.mp4')[0];
    const good = offline.filter(r => r.name === 't.mp4')[0];
    assert.equal(broken && broken.health, MISSING_LINE, 'the incomplete copy must be named before any tap: ' + JSON.stringify(offline));
    assert.equal(good && good.health, '(hidden)', 'the complete copy must not carry a warning: ' + JSON.stringify(offline));

    // Round 16502 (w14) closed the other half of this: a row whose bytes are gone no longer offers a chip that could
    // only answer a refusal, so the open chip on the broken row is disabled and nothing is left to press. The refusal
    // sentence stays in the app for the case the store fails while a copy that was whole is opened.
    const refused = await page.evaluate(() => {
      const art = Array.from(document.querySelectorAll('#offlineRows432 article')).filter(a => a.querySelector('strong').textContent === 't2.mp4')[0];
      const chip = art.querySelector('.offline-open432');
      return { disabled: chip.disabled, label: chip.textContent.trim(), sources: Array.from(document.querySelectorAll('video')).filter(v => v.currentSrc).length };
    });
    assert.equal(refused.disabled, true, 'the incomplete copy must not offer an open chip that can only refuse: ' + JSON.stringify(refused));
    assert.equal(refused.sources, 0, 'the incomplete copy must not set a video source: ' + JSON.stringify(refused));

    const opened = await openRow('t.mp4');
    assert.equal(opened.status, OPENED_LINE, 'the complete copy must open: ' + JSON.stringify(opened));
    const played = await play();
    assert.equal(played.error, undefined, 'the complete copy must play offline: ' + JSON.stringify(played));
    assert.equal(played.currentTime >= 0.9, true, 'the complete copy must run to the end, not just load: ' + JSON.stringify(played));

    console.log('a cached copy plays and a missing one says so: ' + JSON.stringify({ saved: saved.length, broken: broken.health, refused: refused.status, opened: opened.status, played }));
  } finally {
    await context.close(); await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
