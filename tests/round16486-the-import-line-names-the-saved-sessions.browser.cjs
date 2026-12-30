// Round 16486 (w14): the import line names the saved offline sessions the backup brought.
//
// Worker 14. Measured on the base: a backup holding one named offline session imported into a device with no media answered
// "Imported 0 queued, 0 favourites and 0 playlists." and nothing else, while the session appeared on the shelf card a screen
// away. The line counts the queue, the favourites and the playlists, and now names the sessions too, with the reminder the
// shelf gives - their copies stay on the device that saved them. The line's own words are asserted unchanged, so the clause
// is added after them rather than in place of them.
//
// Run with: node tests/round16486-the-import-line-names-the-saved-sessions.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const SESSION = 'saved offline session';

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

async function boot(browser, origin) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; const d = document.getElementById('offlineSaved435'); if (d) d.open = true; });
  return p;
}

const msg = (p) => p.evaluate(() => ({
  line: ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  saved: Array.from(document.querySelectorAll('#offlineSavedRows435 article')).map((a) => (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120)),
}));

async function importBackup(p, file) {
  await p.setInputFiles('#libImportFile', file);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const card = document.querySelector('#vpAskBg .vp-ask-card'); if (!card) return; const b = Array.from(card.querySelectorAll('button')).find((x) => !/cancel|back/i.test((x.textContent || '').trim())); if (b) b.click(); }).catch(() => {});
  // a settings restore reloads the page, so the line is read after the document has settled again
  await p.waitForTimeout(1500);
  try { await p.waitForLoadState('domcontentloaded', { timeout: 25000 }); } catch (e) {}
  try { await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 }); } catch (e) {}
  await p.waitForTimeout(2500);
  return msg(p);
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-impmsg-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const a = path.join(tmp, 'aa.mp4'), bfile = path.join(tmp, 'bb.mp4');
  fs.writeFileSync(a, Buffer.alloc(1048576, 3));
  fs.writeFileSync(bfile, Buffer.alloc(2097152, 5));
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  try {
    // a backup that carries one named offline session over two saved copies
    const p = await boot(browser, origin);
    await p.setInputFiles('#offlineFiles432', [a, bfile]);
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved: 2\./.test((s.textContent || '').trim()); }, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { Array.from(document.querySelectorAll('#offlineRows432 .offline-choose435')).forEach((x) => { if (!x.checked) x.click(); }); });
    await p.waitForTimeout(800);
    await p.evaluate(() => { const n = document.getElementById('offlineSavedName435'); n.value = 'Trip'; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.evaluate(() => { const x = document.getElementById('offlineSavedSave435'); if (x && !x.disabled) x.click(); });
    await p.waitForTimeout(1500);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate(() => { const x = document.getElementById('libExport'); if (x) x.click(); })]);
    const withSession = path.join(tmp, 'with-session.json'); await dl.saveAs(withSession);

    // (a) the import line names the session the backup brought
    const q = await boot(browser, origin);
    const got = await importBackup(q, withSession);
    assert.ok(got.line.indexOf(SESSION) >= 0, '(a) the import line names the saved offline session: ' + JSON.stringify(got));
    assert.ok(/^Imported 0 queued, 0 favourites and 0 playlists\./.test(got.line),
      '(a) and the line keeps the words it always had: ' + JSON.stringify(got));
    assert.ok(/1 saved offline session came with this backup\. Its copies stay on the device that saved them\./.test(got.line),
      '(a) and says what came with it, in the shelf\'s own words: ' + JSON.stringify(got));
    assert.ok(got.saved.length === 1 && /Trip/.test(got.saved[0]) && /Missing or incomplete saved copies: 2/.test(got.saved[0]),
      '(a) and the session is on this device with its two copies missing: ' + JSON.stringify(got));
    console.log('(a) PASS - ' + got.line);

    // The clause is written only when the file carried a session (sess16486 > 0); the case above is the one that was
    // missing on the base, and the sentence it appends leaves the line's own words untouched.
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
