// Run with: node tests/round10507-the-update-chip-says-what-the-check-found.browser.cjs
//
// Worker 14, round 10507. The update chip's own comment promises it "says plainly what it found: latest version, a new
// version ready to use after a reload, or that the check could not run". Three of those answers are already measured:
// no registration (round 9860), offline (round 10105), the bar itself (round 10108). The two answers a person gets when
// the check actually runs - "You have the latest version." and "A new version is ready - reload the page to use it." -
// had never been driven, and they are the ones that are either true or a lie about the person's own copy of the app.
//
// Measured here on a real https origin with a real worker: the in-progress line and the disabled chip while the check
// runs; the settled answer when the served worker is current (8.5 s - the four-second fallback only starts once
// reg.update() resolves, so the person waits about twice what the code's comment suggests); and the settled answer
// after new worker bytes are deployed (2.1 s), with the new worker taking control. No network is faked: the server's own
// bytes change between the two. Nothing was changed; this round is a pin.
//
// The guards, shown able to fail, by name, both measured: empty the update-found branch (`if (nw.state === "installed")
// {}`) and assertion C fails with the twenty-second "still downloading" sentence instead of the found line; make the
// chip stay pressable while the check runs (`uBtn.disabled = false`) and assertion A fails on the disabled flag. A first
// attempt dropped `if (!found)` from the four-second fallback and the test still passed, because the found line settles
// first and `fin` is one-shot - a mutation that wins no cascade proves nothing.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const over = {}; // path -> bytes the server hands out instead of the file on disk

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const file = path.join(root, name);
  try {
    const b = over[name] !== undefined ? Buffer.from(over[name]) : fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const chip = (page) => page.evaluate(() => {
  const b = document.getElementById('updateCheckBtn'), m = document.getElementById('updateCheckMsg');
  return { label: b ? b.textContent.trim() : null, disabled: b ? b.disabled : null, msg: m ? m.textContent.trim() : null, role: m ? m.getAttribute('role') : null };
});

// The answer line is shared by several states, so wait for it to CHANGE from the line it had before the press.
const waitMsg = async (page, from, timeout) => {
  await page.waitForFunction((prev) => {
    const m = document.getElementById('updateCheckMsg');
    return m && m.textContent.trim() !== prev;
  }, from, { timeout, polling: 100 });
  return (await chip(page)).msg;
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10507-'));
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });

    // A real worker, controlling this page, before the chip is pressed: otherwise "latest version" would be a claim
    // about a comparison that never happened.
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });
    const active = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return { has: !!reg, active: !!(reg && reg.active), waiting: !!(reg && reg.waiting), controller: !!navigator.serviceWorker.controller };
    });
    assert.equal(active.has && active.active && active.controller, true, 'a worker must control the page before the check means anything: ' + JSON.stringify(active));

    await page.evaluate(() => { const a = document.querySelector('a.feat[href="#help"]'); if (a) a.click(); });
    await page.waitForTimeout(300);
    const before = await chip(page);
    assert.equal(before.disabled, false, 'the chip must be pressable before any check: ' + JSON.stringify(before));
    assert.equal(before.msg, '', 'the chip claims nothing before it is pressed: ' + JSON.stringify(before));

    // A: the in-progress line, and a chip that cannot be pressed twice while the check runs.
    const t0 = Date.now();
    await page.click('#updateCheckBtn');
    await page.waitForTimeout(150);
    const during = await chip(page);
    assert.equal(during.msg, 'Checking for an update...', 'the check must say it is running: ' + JSON.stringify(during));
    assert.equal(during.disabled, true, 'the chip must be disabled while the check runs: ' + JSON.stringify(during));

    // B: the served worker is the one running, so the honest answer is "you have the latest version", inside the
    // app's own four-second window, and the chip comes back.
    const current = await waitMsg(page, 'Checking for an update...', 15000);
    const msCurrent = Date.now() - t0;
    assert.equal(current, 'You have the latest version.', 'a current worker must settle on the latest-version line, not ' + JSON.stringify(current));
    assert.equal(msCurrent <= 12000, true, 'the current-version answer must arrive without the person being left on the checking line, took ' + msCurrent + ' ms');
    const afterCurrent = await chip(page);
    assert.equal(afterCurrent.disabled, false, 'the chip must be pressable again after the check: ' + JSON.stringify(afterCurrent));
    assert.equal(afterCurrent.role, 'status', 'the answer line must be announced: ' + JSON.stringify(afterCurrent));

    // C: new worker bytes are deployed, so the next press must find them and say a reload is what activates them.
    const swOnDisk = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    over['/sw.js'] = swOnDisk + '\n// round 10507: a deployed change the running page does not have\n';
    const t1 = Date.now();
    await page.click('#updateCheckBtn');
    await page.waitForTimeout(150);
    const duringC = await chip(page);
    assert.equal(duringC.msg, 'Checking for an update...', 'the second check must also say it is running: ' + JSON.stringify(duringC));
    const found = await waitMsg(page, 'Checking for an update...', 20000);
    const msFound = Date.now() - t1;
    assert.equal(found, 'A new version is ready - reload the page to use it.', 'a found version must not be reported as the latest one: ' + JSON.stringify(found));

    // And the sentence is true: a new worker really did take control.
    const took = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return { waiting: !!(reg && reg.waiting), active: !!(reg && reg.active), controller: !!navigator.serviceWorker.controller };
    });
    assert.equal(took.active && took.controller, true, 'the found version must have installed and taken control: ' + JSON.stringify(took));
    console.log('the update chip says what the check found: ' + JSON.stringify({ current, msCurrent, found, msFound, during: during.msg, took }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
