// Run: node tests/round14841-the-readiness-count-keeps-its-total.browser.cjs
// Round 14841 (w19): "Check offline readiness" names the same total whether the copy is complete or emptied. Measured on
// the base over a real https origin with a real controlling worker: a full copy said "Offline copy ready: 11/11 app
// files saved", and with the shell cache emptied it said "Offline copy incomplete: 0 of 6 app files saved" - the worker
// lists the app scripts it finds in the saved page, so with the page gone it counted only the six fixed shell paths and
// the app looked smaller than it is.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
function body(p) {
  if (p === '/' || p === '/index.html') return { type: 'text/html', data: fs.readFileSync(root + '/index.html') };
  try { const f = path.join(root, p); return { type: TYPES[path.extname(f)] || 'application/octet-stream', data: fs.readFileSync(f) }; } catch (e) { return null; }
}
function serve(req, res) {
  const host = String(req.headers.host || '').split(':')[0];
  if (/^i\d*\.ytimg\.com$/.test(host) || host === 'img.youtube.com') { res.setHeader('content-type', 'image/png'); res.setHeader('access-control-allow-origin', '*'); return res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64')); }
  const url = new URL(req.url, 'http://localhost');
  const b = body(decodeURIComponent(url.pathname));
  if (!b) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', b.type); res.setHeader('cache-control', 'no-cache'); res.end(b.data);
}
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-ready-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,DNS:i.ytimg.com'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); } catch (e) {} });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    async function check() {
      await page.evaluate(() => { const b = document.getElementById('offlineCheckBtn'); if (b) b.click(); });
      await page.waitForTimeout(2500);
      return page.evaluate(() => (document.getElementById('offlineCheckMsg') || {}).textContent || '');
    }
    const full = await check();
    const fullMatch = full.match(/Offline copy ready: (\d+)\/(\d+) app files saved/);
    assert.ok(fullMatch, 'a complete copy says it is ready: ' + JSON.stringify(full));
    const total = Number(fullMatch[2]);
    assert.ok(total >= 7, 'the total counts the page scripts as well as the six shell paths: ' + JSON.stringify(full));
    await page.evaluate(async () => {
      const names = await caches.keys();
      const name = names.find((n) => /^vp-shell-/.test(n));
      const c = await caches.open(name);
      for (const k of await c.keys()) await c.delete(k);
    });
    const empty = await check();
    const emptyMatch = empty.match(/Offline copy incomplete: 0 of (\d+) app files saved/);
    assert.ok(emptyMatch, 'an emptied copy says it is incomplete: ' + JSON.stringify(empty));
    assert.equal(Number(emptyMatch[1]), total, 'the emptied copy names the same total the full one did: ' + JSON.stringify({ full, empty }));
    process.exit(0);
  } finally {
    await browser.close(); server.close();
  }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
