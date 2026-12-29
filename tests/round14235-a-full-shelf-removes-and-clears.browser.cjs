// Round 14245 (downloader): a full offline shelf still lets a person take one copy out, put one back, and clear it.
//
// The shelf promises "Up to 20 files, 100 MB each and 250 MB total" and, since 13732, says which limit refused a file. What nobody had
// driven is the shelf once it is full: the twenty-first file refused, then a copy removed from a full shelf, a new file taken in its
// place, and clear-all from twenty. Measured on 2026-12-25, all of it holds - this guard is here so it keeps holding, because every one of
// those paths is a place where a full shelf could leave a person stuck with twenty copies and no way to change them.
//
// Two instrument traps, both hit while measuring and both avoided here: the shelf asks with the app's OWN confirm (window.vpConfirm, a
// modal in the page), not a browser dialog, so a run that clicks the row's Remove and waits for a browser dialog measures a cancelled
// removal; and the row's own delete chip is the third chip in the row (open, export, remove), not the first button.
const R = __dirname + '/';
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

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

const state = (p) => p.evaluate(() => ({
  status: (document.getElementById('offlineStatus432') || {}).textContent.trim(),
  count: (document.getElementById('offlineCount432') || {}).textContent.trim(),
  rows: document.querySelectorAll('#offlineRows432 article').length,
  clearAll: !(document.getElementById('offlineClearAll8129') || {}).hidden,
}));

// the app's own confirm, which is a modal in the page - not a browser dialog
const confirmInPage = (p, pattern) => p.evaluate((src) => {
  const re = new RegExp(src, 'i');
  const dialogs = [...document.querySelectorAll('[role=dialog], dialog, .modal, .vp-modal, .confirm')]
    .filter((d) => d.offsetParent !== null || d.tagName === 'DIALOG');
  const buttons = dialogs.length ? [...dialogs[dialogs.length - 1].querySelectorAll('button')]
    : [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
  const b = buttons.find((x) => re.test(x.textContent.trim()));
  if (!b) return null;
  b.click();
  return b.textContent.trim();
}, pattern);

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-shelf-'));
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
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    } catch (e) {}
  });
  const p = await ctx.newPage();
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.evaluate(() => { document.getElementById('offlineShelf432').open = true; });

    // twenty in one pick
    await p.setInputFiles('#offlineFiles432', clips.slice(0, 20));
    await p.waitForFunction(() => /Saved: 20\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    const full = await state(p);
    if (full.rows !== 20) throw new Error('twenty copies must be on the shelf: ' + JSON.stringify(full));
    if (!full.count.includes('20')) throw new Error('the count line must name twenty files: ' + JSON.stringify(full.count));
    if (!full.clearAll) throw new Error('a full shelf must offer clear-all: ' + JSON.stringify(full));

    // the twenty-first is refused, in words
    await p.setInputFiles('#offlineFiles432', [clips[20]]);
    // a shelf that wrongly takes the file never answers with "Saved: 0.", so the wait is allowed to run out and the assertion below
    // says what happened instead of a timeout
    await p.waitForFunction(() => /Saved: 0\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 20000 }).catch((e) => { throw new Error('round14235-a-full-shelf-removes-and-clears: the offline line never reached "Saved: 0" within its timeout - the state this guard reads next is that line, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.waitForTimeout(800);
    const refused = await state(p);
    if (refused.rows !== 20) throw new Error('the refused file must not be added: ' + JSON.stringify(refused));
    if (!/holds 20 files at most/.test(refused.status)) throw new Error('the refusal must name the file cap: ' + JSON.stringify(refused.status));

    // one copy out of a full shelf
    await p.evaluate(() => {
      const row = document.querySelector('#offlineRows432 article');
      const b = [...row.querySelectorAll('button')].find((x) => /remove/i.test(x.getAttribute('aria-label') || ''));
      b.click();
    });
    await p.waitForTimeout(800);
    const removed = await confirmInPage(p, 'Remove offline copy');
    if (!removed) throw new Error('removing a copy from a full shelf must ask first, and the ask was not on the page');
    await p.waitForTimeout(1800);
    const afterRemove = await state(p);
    if (afterRemove.rows !== 19) throw new Error('a full shelf must give one copy up: ' + JSON.stringify(afterRemove));
    if (!/Offline copy removed/.test(afterRemove.status)) throw new Error('and say so: ' + JSON.stringify(afterRemove.status));

    // and a new file takes its place
    await p.setInputFiles('#offlineFiles432', [clips[20]]);
    await p.waitForFunction(() => /Saved: 1\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const afterAdd = await state(p);
    if (afterAdd.rows !== 20) throw new Error('the place a removed copy left must take a new file: ' + JSON.stringify(afterAdd));

    // clear-all from twenty
    await p.evaluate(() => { const b = document.getElementById('offlineClearAll8129'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(800);
    const cleared = await confirmInPage(p, 'Remove all offline copies');
    if (!cleared) throw new Error('clearing a full shelf must ask first, and the ask was not on the page');
    await p.waitForTimeout(2200);
    const afterClear = await state(p);
    if (afterClear.rows !== 0) throw new Error('clear-all must empty a full shelf: ' + JSON.stringify(afterClear));
    if (afterClear.count !== '') throw new Error('and the count line must go with it: ' + JSON.stringify(afterClear.count));
    if (afterClear.clearAll) throw new Error('and the clear-all control must go: ' + JSON.stringify(afterClear));

    console.log('PASS a full shelf refuses the twenty-first in words, gives a copy up, takes a new file and clears: '
      + JSON.stringify({ full: full.count, refused: refused.status.slice(0, 80), afterRemove: afterRemove.count, afterClear: afterClear.status }));
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error(String((e && e.message) || e).slice(0, 500)); process.exitCode = 1; });
