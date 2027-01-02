// Run with: node tests/round9865-a-saved-copy-never-leaves-the-device.browser.cjs
//
// Round 9865 (worker 14): the shelf card says "Only files you choose from this device are copied here. Nothing is
// uploaded and no YouTube video is downloaded." That is the one offline sentence a person makes a decision on, and
// no test in this repository had ever watched for it. It cannot be proved by the usual harness, which aborts every
// off-origin request: an instrument that forbids the thing it is testing for returns zero for the wrong reason.
//
// So the network is open and a recording proxy sits in front of it. Chrome is launched with
// --proxy-server=127.0.0.1:<port> and --proxy-bypass-list=<-loopback>, which sends the app's own localhost origin
// through the proxy too, so every request the page OR THE SERVICE WORKER makes is seen - a page-level route does
// not see the worker's own fetches (measured while chasing the thumbnail cache), and an upload from there would be
// invisible to it.
//
// A zero means nothing unless the recorder is shown able to catch something: before the app does anything, the
// page POSTs 64 bytes to a host that does not exist, and the test requires that CONNECT to appear in the log. Only
// then is "no other host was contacted" evidence.
//
// Mutation: put a fetch of the file's bytes into the shelf's save handler and this test fails naming the host it
// went to.
const { chromium } = require('playwright');
const https = require('node:https');
const http = require('node:http');
const net = require('node:net');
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9865-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway localhost certificate: ' + String(e.message).split('\n')[0]);
  }
  const origin = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => origin.listen(0, '127.0.0.1', r));
  const originPort = origin.address().port;
  const base = 'https://localhost:' + originPort;

  // The recorder: every CONNECT (https) and every plain request the browser makes, whoever makes it.
  const log = [];
  const proxy = http.createServer((req, res) => {
    log.push({ kind: 'request', host: String(req.headers.host || ''), method: req.method, url: req.url });
    res.statusCode = 502; res.end();
  });
  proxy.on('connect', (req, socket, head) => {
    const [host, port] = String(req.url || '').split(':');
    log.push({ kind: 'connect', host, port: Number(port || 443) });
    const up = net.connect(Number(port || 443), host, () => {
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head && head.length) up.write(head);
      up.pipe(socket); socket.pipe(up);
    });
    up.on('error', () => { try { socket.destroy(); } catch (e) {} });
    socket.on('error', () => { try { up.destroy(); } catch (e) {} });
  });
  await new Promise(r => proxy.listen(0, '127.0.0.1', r));
  const proxyPort = proxy.address().port;

  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost',
      '--proxy-server=http://127.0.0.1:' + proxyPort,
      // Chrome skips the proxy for loopback by default; without this the app's own origin would be invisible and
      // the log would look empty for the wrong reason.
      '--proxy-bypass-list=<-loopback>',
      // Chrome's own background traffic is not the app's; these turn off the ones that reached out in the first run
      // (optimizationguide-pa.googleapis.com, three times). The idle window below catches any that survive.
      '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-first-run',
      '--disable-features=OptimizationHints,OptimizationGuideModelDownloading,Translate,MediaRouter'],
  });
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await context.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      } catch (e) {}
    });
    await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });

    // 1. The recorder is shown able to catch an upload before its silence is used as evidence.
    const before = log.length;
    await page.evaluate(async () => {
      try { await fetch('https://beacon.invalid/upload', { method: 'POST', body: 'x'.repeat(64), mode: 'no-cors' }); } catch (e) {}
    });
    await page.waitForTimeout(1500);
    const beacon = log.slice(before).filter(e => e.host && e.host.indexOf('beacon.invalid') >= 0);
    assert.ok(beacon.length > 0, 'the recorder must see a deliberate upload before its silence about the app means anything (log since the beacon: ' + JSON.stringify(log.slice(before)) + ')');

    // 1b. A quiet window: whatever the browser itself talks to on its own is the baseline, so the app's window can
    // be judged against it rather than against a zero that Chrome's own chatter would break.
    const idleStart = log.length;
    await page.waitForTimeout(4000);
    const isOurs = (e) => (e.kind === 'connect' ? (e.host === 'localhost' && e.port === originPort) : String(e.host).indexOf('localhost:' + originPort) === 0);
    const baseline = new Set(log.slice(idleStart).filter(e => !isOurs(e)).map(e => e.host));

    // 2. The app's own path: a chosen device file saved to the shelf, opened and played.
    await page.evaluate(() => {
      const sec = document.getElementById('lp');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('lp');
      const d = document.getElementById('offlineShelf432');
      if (d && !d.open) d.open = true;
    });
    await page.waitForTimeout(300);
    const start = log.length;
    await page.locator('#offlineFiles432').setInputFiles(fixture('stereo'));
    await page.waitForFunction(() => /Saved:/.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    const saved = await page.evaluate(() => document.getElementById('offlineStatus432').textContent);
    assert.match(saved, /Saved: 1\./, 'the file must really be saved to the shelf, or there was nothing to watch: ' + saved);
    await page.locator('#offlineRows432 button', { hasText: 'Open offline copy' }).first().click();
    await page.waitForTimeout(2500);
    const played = await page.evaluate(() => { const v = document.getElementById('lpVideo'); return { readyState: v ? v.readyState : 0, src: v ? (v.currentSrc || '') : '' }; });
    assert.equal(played.readyState >= 2, true, 'the copy must really open from the device, or this proves nothing about the save: readyState ' + played.readyState);
    assert.match(played.src, /^blob:/, 'the opened copy must be the device blob, not a network URL: ' + played.src);

    // 3. Nothing left the device: no host other than the app's own origin was contacted while it was saved and
    // played. The window legitimately holds no requests at all - a shelf copy is a blob and an IndexedDB record -
    // so the recorder's liveness is proved by a second beacon AFTER it, not by traffic the app never makes.
    const during = log.slice(start);
    const mark = log.length;
    await page.evaluate(async () => {
      try { await fetch('https://beacon2.invalid/upload', { method: 'POST', body: 'y'.repeat(64), mode: 'no-cors' }); } catch (e) {}
    });
    await page.waitForTimeout(1500);
    const second = log.slice(mark).filter(e => e.host && e.host.indexOf('beacon2.invalid') >= 0);
    assert.ok(second.length > 0, 'the recorder must still be catching requests after the app window, or its silence during that window means nothing');
    const foreign = during.filter(e => !isOurs(e) && !baseline.has(e.host));
    assert.deepEqual(foreign, [], 'saving and playing a chosen device file must contact nothing else (the app said "Nothing is uploaded"): ' + JSON.stringify(foreign));
    const ours = during.filter(isOurs);
    assert.equal(ours.length, 0, 'a shelf copy is a blob and a store record: the window should hold no requests at all, and if it holds some they must be the app\'s own (found: ' + JSON.stringify(ours) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS nothing leaves the device: with a recording proxy in front of the browser (proved by a 64-byte beacon to beacon.invalid), saving a chosen file to the shelf and playing it back contacted only ' + base + ' - ' + during.length + ' requests in the window (none at all, as a blob copy should be), no host the idle baseline did not already have, and the recorder still live afterwards.');
  } finally {
    await browser.close();
    await new Promise(r => origin.close(r));
    await new Promise(r => proxy.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
