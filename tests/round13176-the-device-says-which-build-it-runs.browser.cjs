// Round 13176 (worker 14): Help says which build this device is running.
//
// The app never told a person which build their own device had. A note that a new version was ready, a reload, and then
// nothing: no way to see what they ended up on, and no way to answer "am I on the new one?" over the phone. This proves
// the line exists, that it is one short id rather than a list of file names, that the id is stable while the build is,
// and that it is worked out from EVERY app script the document names - so a build that renamed app-2 changes it, and a
// sixth bundle counts the day it appears, which a check that read app-1 alone could never do.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const NAMED = (html.match(/app-[1-9]\.[0-9a-f]{10}\.js/g) || []).filter((v, i, a) => a.indexOf(v) === i);
const APP2 = NAMED.filter((n) => n.indexOf('app-2.') === 0)[0];

const withMark = (name, mark) => {
  const body = fs.readFileSync(path.join(root, name), 'utf8') + '\nwindow.' + mark + ' = 1;\n';
  const renamed = name.replace(/[0-9a-f]{10}\.js$/, crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js');
  return { renamed, body };
};

async function withOrigin(over, fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13176-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (over.has(p)) {
      res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
      res.setHeader('cache-control', 'no-cache');
      res.end(over.get(p));
      return;
    }
    try {
      const b = fs.readFileSync(path.join(root, p));
      res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
      res.setHeader('cache-control', 'no-cache');
      res.end(b);
    } catch (e) { res.statusCode = 404; res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    await fn({ origin, ctx });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

// The language goes in as an argument: addInitScript serialises the function, so a captured variable would arrive
// undefined and every case would silently run in English.
const prefs = (lang) => {
  try {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-offline-told.v1', '1');
  } catch (e) {}
};

async function openApp(origin, ctx, lang) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(prefs, lang || 'en');
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  // A page that never defines the fill is the red case, and the assertions below are what say so in words.
  await page.waitForFunction(() => typeof window.__vpBuildId13176 === 'function', null, { timeout: 20000 }).catch((e) => { throw new Error('round13176-the-device-says-which-build-it-runs: the build-id function never appeared on the page within its timeout - the value this guard reads next comes from it, so a timeout here is the finding, not a slow box: ' + e.message); });
  await page.waitForTimeout(600);
  return { page, errors };
}

async function lineOf(page) {
  return await page.evaluate(() => {
    const el = document.getElementById('buildLine13176');
    return el ? String(el.textContent || '').trim() : null;
  });
}

(async () => {
  // ---- 1. the line exists, is one short id, and holds still while the build does ----------------------------------
  let idA = null;
  await withOrigin(new Map(), async ({ origin, ctx }) => {
    const { page, errors } = await openApp(origin, ctx, 'en');
    const line = await lineOf(page);
    assert.ok(line, 'Help says which build this device is running: ' + JSON.stringify(line));
    const m = /^Version on this device: ([0-9a-f]{8})$/.exec(line);
    assert.ok(m, 'the line is one short id, not a list of file names: ' + JSON.stringify(line));
    idA = m[1];
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.__vpBuildId13176 === 'function', null, { timeout: 20000 }).catch((e) => { throw new Error('round13176-the-device-says-which-build-it-runs: the build-id function never reappeared within its timeout - the version line this guard reads next comes from it, so a timeout here is the finding, not a slow box: ' + e.message); });
    await page.waitForTimeout(600);
    const again = await lineOf(page);
    assert.equal(again, line, 'the same build reads the same id on a second load: ' + JSON.stringify(again));
    console.log('1 plain    : ' + line + ' (stable across a reload)');
    await page.close();
  });

  // ---- 2. a build that renamed app-2 changes the id, with the same number of bundles ------------------------------
  const two = withMark(APP2, '__vpBuildRenamed2');
  await withOrigin(new Map([
    ['/index.html', html.split(APP2).join(two.renamed)],
    ['/' + two.renamed, two.body],
  ]), async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    const line = await lineOf(page);
    const m = /^Version on this device: ([0-9a-f]{8})$/.exec(String(line || ''));
    assert.ok(m, 'the line is still one short id on a build that renamed app-2: ' + JSON.stringify(line));
    assert.notEqual(m[1], idA, 'a build that renamed app-2 must read a different id, and the app-1 bundle did not change: ' + JSON.stringify(line) + ' vs ' + idA);
    console.log('2 renamed  : ' + line + ' (app-1 untouched, so a check that read app-1 alone would say ' + idA + ')');
    await page.close();
  });

  // ---- 3. a sixth bundle counts the day it appears ---------------------------------------------------------------
  const sixBody = 'window.__vpBuildSix = 1;\n';
  const sixName = 'app-6.' + crypto.createHash('sha1').update(sixBody).digest('hex').slice(0, 10) + '.js';
  await withOrigin(new Map([
    ['/index.html', html.replace('</body>', '<script src="' + sixName + '"></script>\n</body>')],
    ['/' + sixName, sixBody],
  ]), async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    const line = await lineOf(page);
    const m = /^Version on this device: ([0-9a-f]{8})$/.exec(String(line || ''));
    assert.ok(m, 'the line is still one short id with six bundles: ' + JSON.stringify(line));
    assert.notEqual(m[1], idA, 'a sixth bundle must change the id: ' + JSON.stringify(line) + ' vs ' + idA);
    console.log('3 sixth    : ' + line + ' (five bundles plus app-6)');
    await page.close();
  });

  // ---- 4. in Hindi the line uses the app's own word for a version ------------------------------------------------
  await withOrigin(new Map(), async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'hi');
    // The pack is applied after the first paint (applyLang runs again on vp-lang-done441), so the line is read once the
    // page says it is in Hindi - not a fixed wait.
    // The pack is applied after the first paint (applyLang runs again on vp-lang-done441), so wait until the app has
    // the Hindi row at all - then the assertion below is about the line, not about the wait.
    await page.waitForFunction(() => window.T && window.T('Version on this device') !== 'Version on this device', null, { timeout: 20000 }).catch((e) => { throw new Error('round13176-the-device-says-which-build-it-runs: the page never had the reader\'s-language wording for "Version on this device" within its timeout - the state this guard measures below is that wording, so a timeout here is the finding, not a slow box: ' + e.message); });
    await page.waitForTimeout(600);
    const line = await lineOf(page);
    assert.ok(line && line.indexOf('\u0938\u0902\u0938\u094d\u0915\u0930\u0923') >= 0, 'in Hindi the line uses the app\u2019s own word for a version (the one the update note already uses): ' + JSON.stringify(line));
    assert.ok(/[0-9a-f]{8}$/.test(String(line)), 'and still ends in the id: ' + JSON.stringify(line));
    console.log('4 hindi    : ' + line);
    await page.close();
  });

  console.log('round 13176: the device says which build it runs');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
