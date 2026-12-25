// Run with: node tests/round9867-the-backup-says-what-it-leaves-out.browser.cjs
//
// Round 9867 (worker 14): the shelf card says "Keep the originals. ... Video and audio files are not included in
// JSON backups." - and the exported file said nothing about it. Measured on the base bbf90d7: a backup taken with a
// shelf copy present carried queue, favourites, later, playlists, moments, notes, history, settings and no word
// about the saved copies, so the one person who needs to know is the one holding the file after the app is gone,
// reading a backup that looks complete.
//
// The fix puts a sentence in the file itself, next to exportedAt, where a text editor, a notes app or a chat will
// show it. It is inert on import: the importer reads the keys it knows, so this test also proves a round trip with
// the new field present still restores the library rather than refusing the file.
//
// Mutation: remove the `notIncluded` field from vpBuildBackup282 and this test fails saying the file does not name
// what it leaves out.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const fixture = require('./round799-sqrt-fixture.cjs');

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9867-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway localhost certificate: ' + String(e.message).split('\n')[0]);
  }
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await context.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav one' }], later: [], hist: [] }));
      } catch (e) {}
    });
    const boot = async () => { await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 }); };
    await boot();

    // A shelf copy is present, which is exactly the thing the backup leaves out.
    await page.evaluate(() => {
      const sec = document.getElementById('lp');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('lp');
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) d.open = true;
    });
    await page.waitForTimeout(300);
    await page.locator('#offlineFiles432').setInputFiles(fixture('stereo'));
    await page.waitForFunction(() => /Saved:/.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    const shelf = await page.evaluate(() => document.getElementById('offlineStatus432').textContent);
    assert.match(shelf, /Saved: 1\./, 'the shelf copy must really be saved, or the backup has nothing to leave out: ' + shelf);

    // Export it.
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      page.evaluate(() => document.getElementById('libExport').click()),
    ]);
    const file = path.join(tmp, 'backup.json');
    await download.saveAs(file);
    const raw = fs.readFileSync(file, 'utf8');
    const backup = JSON.parse(raw);
    assert.equal(backup.app, 'hd-video-player', 'the export must be this app\'s backup: ' + String(backup.app));

    // The sentence a person holding the file needs, in the file.
    assert.equal(typeof backup.notIncluded, 'string', 'the backup must say what it leaves out - the shelf copies are in no JSON backup: keys were ' + Object.keys(backup).join(', '));
    assert.match(backup.notIncluded, /shelf cop/i, 'the sentence must name the shelf copies by the name the card uses: ' + backup.notIncluded);
    assert.match(backup.notIncluded, /not in this backup|not included/i, 'the sentence must say they are not in the file: ' + backup.notIncluded);

    // And it is inert: the same file still imports, with the library it carried.
    await page.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
    await boot();
    await page.locator('#libImportFile').setInputFiles(file);
    await page.waitForTimeout(2000);
    const after = await page.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { favs: (lib.favs || []).length, id: ((lib.favs || [])[0] || {}).id || null, msg: (document.getElementById('libBackupMsg') || {}).textContent || '' };
    });
    assert.equal(after.favs, 1, 'a backup carrying the new sentence must still import its library (message: ' + after.msg + ')');
    assert.equal(after.id, 'dQw4w9WgXcQ', 'and restore the row it carried: ' + after.id);
    assert.deepEqual(errors, []);
    console.log('PASS the backup says what it leaves out: "' + backup.notIncluded.slice(0, 80) + '..." is in the file, and the same file still imports its library.');
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
