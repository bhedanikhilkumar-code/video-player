// Round %NUM% (w14): the update-check chip says what it is doing, and in the ready state it offers the reload.
//
// Worker 14. Measured on the base: the chip's name never moved. It said "Check for updates" while the check ran, and it
// still said it when the sentence beside it read "A new version is ready - reload the page to use it." - so the only
// control on that row offered a check while the words asked for a reload. The guard holds the three states the chip can
// be in, each one reached for real: the same build deployed, a newer build deployed, and a check whose document fetch
// fails. In every one of them the label has to be true for the state, and in the ready state pressing it has to reload
// into the new build.
//
// Run with: node tests/round%NUM%-the-update-chip-says-what-it-is-doing.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const over = new Map();
let deployed = false;
let failCheck = false;

function disk(p) {
  try {
    const b = fs.readFileSync(path.join(root, p));
    return { type: TYPES[path.extname(p)] || 'application/octet-stream', body: b };
  } catch (e) { return null; }
}

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const isDoc = url.pathname === '/' || url.pathname === '/index.html';
  if (isDoc && url.searchParams.has('check') && failCheck) { res.statusCode = 500; res.end('the check cannot be answered'); return; }
  let o = null;
  if (isDoc) o = deployed ? over.get('/') : disk('/index.html');
  else o = over.get(url.pathname) || disk(decodeURIComponent(url.pathname));
  if (!o) { res.statusCode = 404; res.end(); return; }
  res.setHeader('content-type', o.type);
  res.setHeader('cache-control', 'no-cache');
  res.end(o.body);
}

const CHECKING = 'Checking for an update...';
const READY = 'A new version is ready - reload the page to use it.';
const LATEST = 'You have the latest version.';
const FAILED = 'Could not check. Try again.';
const IDLE = 'Check for updates';
const RELOAD = 'Reload now';

function buildDeploy() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const m = html.match(/app-1\.[0-9a-f]+\.js/);
  if (!m) throw new Error('the document names no app-1 bundle');
  const oldName = m[0], newName = 'app-1.bbbbbbbbbb.js';
  over.set('/' + newName, { type: 'application/javascript', body: fs.readFileSync(path.join(root, oldName)) });
  over.set('/', { type: 'text/html', body: Buffer.from(html.split(oldName).join(newName), 'utf8') });
  return { oldName, newName };
}

const chip = (p) => p.evaluate(() => {
  const b = document.getElementById('updateCheckBtn'), m = document.getElementById('updateCheckMsg');
  return {
    label: b ? (b.textContent || '').replace(/\s+/g, ' ').trim() : 'NO-BTN',
    disabled: b ? !!b.disabled : null,
    busy: b ? (b.getAttribute('aria-busy') || '') : '',
    msg: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : 'NO-MSG',
  };
});

async function press(p) {
  await p.evaluate(() => { const b = document.getElementById('updateCheckBtn'); if (b) b.click(); });
}

async function settle(p, seconds) {
  const t0 = Date.now();
  let s = await chip(p);
  const seen = [s.label];
  while (Date.now() - t0 < seconds * 1000) {
    s = await chip(p);
    if (seen[seen.length - 1] !== s.label) seen.push(s.label);
    if (!/checking12528/.test(await p.evaluate(() => { const m = document.getElementById('updateCheckMsg'); return m ? m.className : ''; }))) return { state: s, labels: seen };
    await p.waitForTimeout(200);
  }
  return { state: s, labels: seen };
}

async function boot(browser, origin) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { ctx, p };
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-chipstate-'));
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
  try {
    // (a) the same build: while it checks the chip says it is checking, and it comes back to its own name
    let { ctx, p } = await boot(browser, origin);
    assert.equal((await chip(p)).label, IDLE, '(a) the chip starts on its own name');
    await press(p);
    let a = await settle(p, 30);
    assert.equal(a.state.msg, LATEST, '(a) the sentence for the same build: ' + JSON.stringify(a.state));
    assert.ok(a.labels.indexOf(CHECKING) >= 0, '(a) while the check runs the chip says it is checking (labels seen: ' + JSON.stringify(a.labels) + ')');
    assert.equal(a.state.label, IDLE, '(a) and it comes back to its own name when the check is over: ' + JSON.stringify(a.state));
    console.log('(a) PASS - same build: ' + JSON.stringify(a.labels) + ' -> ' + a.state.msg);
    await ctx.close();

    // (b) a newer build is deployed: the label offers the reload, and pressing it reloads into the new build
    const names = buildDeploy();
    ({ ctx, p } = await boot(browser, origin));   // the page loads the build it will keep running
    deployed = true;                               // and from here the site hands out the newer one
    await press(p);
    const b = await settle(p, 40);
    assert.equal(b.state.msg, READY, '(b) the sentence for a new build: ' + JSON.stringify(b.state));
    assert.equal(b.state.label, RELOAD, '(b) the chip offers the reload the sentence asks for (labels seen: '
      + JSON.stringify(b.labels) + ', state: ' + JSON.stringify(b.state) + ')');
    // the row lives inside the Help section, which is collapsed until a person opens it - the same thing this guard
    // does before it takes the picture, so the picture is the row as it reads with Help open
    await p.evaluate(() => { try { if (window.vpExpandSection) window.vpExpandSection('help'); } catch (e) {} });
    await p.waitForTimeout(400);
    await p.locator('#updateCheckBtn').screenshot({ path: path.join('/downloads', 'round%NUM%-chip-ready.png') });
    await p.locator('#updateCheckMsg').screenshot({ path: path.join('/downloads', 'round%NUM%-msg-ready.png') });
    await Promise.all([
      p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }),
      p.evaluate(() => { const btn = document.getElementById('updateCheckBtn'); if (btn) btn.click(); }),
    ]);
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 }).catch(() => {});
    const after = await p.evaluate(() => ({
      scripts: Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src')).filter((n) => /app-1\./.test(n || '')),
      label: (document.getElementById('updateCheckBtn') || {}).textContent || '',
    }));
    assert.ok(after.scripts.join(' ').indexOf(names.newName) >= 0,
      '(b) pressing the chip reloads into the new build (running: ' + after.scripts.join(',') + ')');
    assert.equal(after.label.trim(), IDLE, '(b) the page that comes back starts on the chip\'s own name');
    console.log('(b) PASS - new build: ' + JSON.stringify(b.labels) + ' -> ' + b.state.msg + ', press reloads into ' + names.newName);
    await ctx.close();

    // (c) a check that cannot be answered: the label does not promise a reload it cannot deliver
    deployed = false;
    ({ ctx, p } = await boot(browser, origin));
    failCheck = true;                              // the check's document fetch answers 500 from here
    await press(p);
    const c = await settle(p, 30);
    assert.equal(c.state.msg, FAILED, '(c) the sentence for a failed check: ' + JSON.stringify(c.state));
    assert.equal(c.state.label, IDLE, '(c) a failed check leaves the chip on "Check for updates", which is what pressing it again does (labels seen: '
      + JSON.stringify(c.labels) + ', state: ' + JSON.stringify(c.state) + ')');
    await p.evaluate(() => { try { if (window.vpExpandSection) window.vpExpandSection('help'); } catch (e) {} });
    await p.waitForTimeout(400);
    await p.locator('#updateCheckBtn').screenshot({ path: path.join('/downloads', 'round%NUM%-chip-failed.png') });
    console.log('(c) PASS - failed: ' + JSON.stringify(c.labels) + ' -> ' + c.state.msg);
    await ctx.close();
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
