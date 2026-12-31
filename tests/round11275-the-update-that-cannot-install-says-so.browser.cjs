// Run with: node tests/round11275-the-update-that-cannot-install-says-so.browser.cjs
//
// Worker 14, round 11275. The update chip's own comment says it "says plainly what it found", and round 215 added a
// twenty-second fallback so a slow download does not leave the person on "Checking for an update..." forever. That
// fallback's sentence is "The update is still downloading - it will finish on its own. Check again in a minute."
//
// There is one state it is not true in. The chip listens for the new worker reaching "installed" and answers the found
// line. A worker whose install FAILS never reaches "installed": the browser marks it "redundant" and throws it away.
// Nothing listens for that, so the only answer left is the twenty-second one, and it tells the person the download is
// still going and will finish on its own - for a deploy that will never install. Pressing again repeats it.
//
// Measured here on a real https origin: a worker that rejects its own install, watched by this test through the
// registration's own updatefound/statechange (the browser's record, not the app's words), then the chip's answer. A
// healthy deploy follows in the same run, so the honest line cannot be bought by answering it always.
//
// The guards, shown able to fail, by name, both measured: remove the "redundant" branch and assertion C fails with the
// twenty-second "still downloading" line (or, inside this window, the checking line that precedes it); answer the honest
// line on any statechange (`if (nw.state)`) and assertion D fails, because the healthy install then reports a failure.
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

const STILL = 'The update is still downloading - it will finish on its own. Check again in a minute.';
const CHECKING = 'Checking for an update...';
const HONEST = 'The update could not finish. Try again.';
const FOUND = 'A new version is ready - reload the page to use it.';

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11275-'));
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
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });

    await page.evaluate(() => { const a = document.querySelector('a.feat[href="#help"]'); if (a) a.click(); });
    await page.waitForTimeout(300);

    // A: the chip works at all against the worker that is running, so what follows is a state and not a broken chip.
    const before = await chip(page);
    assert.equal(before.disabled, false, 'the chip must be pressable before any check: ' + JSON.stringify(before));
    await page.click('#updateCheckBtn');
    const latest = await waitMsg(page, CHECKING, 15000);
    assert.equal(latest, 'You have the latest version.', 'the running worker must answer the latest-version line first: ' + JSON.stringify(latest));

    // The test watches the registration itself, so the state below is the browser's record and not the app's claim.
    await page.evaluate(async () => {
      window.__states = [];
      const reg = await navigator.serviceWorker.getRegistration();
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        window.__states.push('found:' + (nw ? nw.state : 'none'));
        if (nw) nw.addEventListener('statechange', () => window.__states.push(nw.state));
      });
    });

    // B: a deploy whose worker cannot install. It parses and it registers; its install rejects, so the browser
    // throws it away as "redundant" and the running worker stays the old one.
    over['/sw.js'] = 'self.addEventListener("install", function (e) {\n' +
      '  e.waitUntil(Promise.reject(new Error("round 11275: a deploy whose worker cannot install")));\n' +
      '});\n';
    const t0 = Date.now();
    await page.click('#updateCheckBtn');
    await page.waitForTimeout(150);
    const during = await chip(page);
    // The failed install can be over before this look, so the running line is allowed to have become the answer.
    assert.ok([CHECKING, HONEST].indexOf(during.msg) >= 0, 'within 150 ms of the press the chip may say the check is running or the honest answer, and nothing else: ' + JSON.stringify(during));

    // C: the browser's own record that the install died - "redundant" is the state a discarded worker ends in.
    await page.waitForFunction(() => (window.__states || []).indexOf('redundant') >= 0, null, { timeout: 20000, polling: 100 });
    const states = await page.evaluate(() => window.__states);
    const died = Date.now() - t0;
    // The answer must follow the failure, not the twenty-second timer that was written for a slow download. The
    // wait here is long enough for that timer to fire, so a run that never answers the failure is caught saying the
    // download "will finish on its own" instead of timing out on the checking line and hiding what the person reads.
    const answered = await (async () => {
      const deadline = Date.now() + 25000;
      let last = null;
      while (Date.now() < deadline) {
        last = (await chip(page)).msg;
        if (last !== CHECKING) return last;
        await page.waitForTimeout(100);
      }
      return last;
    })();
    assert.notEqual(answered, STILL, 'an install that the browser threw away (' + states.join('>') + ', after ' + died +
      ' ms) will never finish on its own, so the chip must not say it will: ' + JSON.stringify({ states, answered }));
    assert.equal(answered, HONEST, 'the answer to a dead install must be the honest line: ' + JSON.stringify({ states, answered }));
    const after = await chip(page);
    assert.equal(after.disabled, false, 'the chip must come back after a failed install: ' + JSON.stringify(after));
    assert.equal(after.role, 'status', 'the answer line must be announced: ' + JSON.stringify(after));

    // D: a healthy deploy in the same run still gets the found line, so the honest line is not answered always.
    const swOnDisk = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    over['/sw.js'] = swOnDisk + '\n// round 11275: a healthy deploy after a broken one\n';
    const t1 = Date.now();
    await page.click('#updateCheckBtn');
    const found = await (async () => {
      const deadline = Date.now() + 25000;
      while (Date.now() < deadline) {
        const m = (await chip(page)).msg;
        if (m !== CHECKING) return m;
        await page.waitForTimeout(100);
      }
      return (await chip(page)).msg;
    })();
    const msFound = Date.now() - t1;
    assert.equal(found, FOUND, 'a healthy install must still answer the found line, not the failure line: ' + JSON.stringify({ found, msFound }));
    const took = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return { waiting: !!(reg && reg.waiting), active: !!(reg && reg.active), controller: !!navigator.serviceWorker.controller };
    });
    assert.equal(took.active && took.controller, true, 'the healthy deploy must have installed and taken control: ' + JSON.stringify(took));
    console.log('the update that cannot install says so: ' + JSON.stringify({ states, died, answered, found, msFound, took }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
