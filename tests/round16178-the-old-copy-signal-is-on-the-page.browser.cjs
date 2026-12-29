// Round 16178 (w14): the old-copy signal is on the page, not only inside the collapsed Help section.
//
// Worker 14. When a newer build is deployed and the page keeps running the one it loaded, the app knows: the readiness
// check asks the worker whether a newer build is deployed (round 13358) and answers "This copy is old. Check for
// updates." - but it paints that sentence into #offlineWhy13206, which lives inside the Help section, and Help carries
// `sec-collapsed` by default. So the one place that knew the copy was old was the one place a person does not open. This
// guard holds both halves: with a newer build deployed the signal is on the page with Help still collapsed (and the
// line inside Help does not repeat it), and with the same build deployed nothing is said.
//
// Run with: node tests/round16178-the-old-copy-signal-is-on-the-page.browser.cjs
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

function disk(p) {
  try {
    const b = fs.readFileSync(path.join(root, p));
    return { type: TYPES[path.extname(p)] || 'application/octet-stream', body: b };
  } catch (e) { return null; }
}

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  // A deploy renames the app bundle and repoints the document. The page already on screen keeps the build it loaded,
  // so the document the site hands out changes under it - which is exactly the state this round is about.
  const isDoc = url.pathname === '/' || url.pathname === '/index.html';
  let o;
  if (isDoc) o = deployed ? over.get('/') : disk('/index.html');
  else o = over.get(p) || disk(p);
  if (!o) { res.statusCode = 404; res.end(); return; }
  res.setHeader('content-type', o.type);
  res.setHeader('cache-control', 'no-cache');
  res.end(o.body);
}

const SENTENCE = 'This copy is old. Check for updates.';
const READY = 'A new version is ready - reload the page to use it.';

function buildDeploy() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const m = html.match(/app-1\.[0-9a-f]+\.js/);
  if (!m) throw new Error('the document names no app-1 bundle');
  const oldName = m[0], newName = 'app-1.bbbbbbbbbb.js';
  const bundle = fs.readFileSync(path.join(root, oldName));
  over.set('/app-1.bbbbbbbbbb.js', { type: 'application/javascript', body: bundle });
  over.set('/', { type: 'text/html', body: Buffer.from(html.split(oldName).join(newName), 'utf8') });
  over.set('/index.html', over.get('/'));
  return { oldName, newName };
}

async function boot(browser, origin) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
  return { ctx, p };
}

const rowState = (p) => p.evaluate(() => {
  const row = document.getElementById('vpOldCopyRow16097');
  const chips = document.getElementById('vpOldCopyChips16097');
  const help = document.getElementById('help');
  const why = document.getElementById('offlineWhy13206');
  const rect = row ? row.getBoundingClientRect() : null;
  return {
    present: !!row,
    text: row ? (row.textContent || '').replace(/\s+/g, ' ').trim() : '',
    visible: !!(row && !row.hidden && rect.width > 0 && rect.height > 0),
    chipsVisible: !!(chips && !chips.hidden && chips.getBoundingClientRect().height > 0),
    helpCollapsed: !!(help && help.classList.contains('sec-collapsed')),
    whyText: why ? (why.textContent || '').trim() : 'MISSING',
  };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-oldcopy-'));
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
  const shots = [];
  try {
    const names = buildDeploy();
    // (a) a newer build is deployed while this page runs the old one
    let { ctx, p } = await boot(browser, origin);
    deployed = true;   // from here the site hands out the new document
    let row = await rowState(p);
    if (!row.present) {
      throw new Error('(a) the old-copy signal is not on the page: #vpOldCopyRow16097 is missing, so a person who does '
        + 'not open Help is never told the copy is old (Help collapsed: ' + row.helpCollapsed + ', help line: "'
        + row.whyText + '")');
    }
    const t0 = Date.now();
    while (Date.now() - t0 < 20000) {
      row = await rowState(p);
      if (row.visible) break;
      await p.waitForTimeout(250);
    }
    assert.ok(row.visible, '(a) the old-copy signal is visible on the page with a newer build deployed (Help collapsed: '
      + row.helpCollapsed + ', row text: "' + row.text + '")');
    assert.equal(row.text, SENTENCE, '(a) the row carries the app\'s own sentence');
    assert.ok(row.chipsVisible, '(a) the row offers its chips on the page');
    assert.ok(row.helpCollapsed, '(a) the signal is on the page while Help stays collapsed');
    assert.equal(row.whyText, '', '(a) the line inside Help does not repeat the same sentence');
    // the row sits in the library section beside the offline controls; the element shot scrolls it into view itself,
    // so the picture is what a person reads there and not the top of a long page
    const shotA = path.join('/downloads', 'round16178-old-copy-page.png');
    await p.locator('#vpOldCopyRow16097').screenshot({ path: shotA });
    const shotA2 = path.join('/downloads', 'round16178-old-copy-chips.png');
    await p.locator('#vpOldCopyChips16097').screenshot({ path: shotA2 });
    shots.push(shotA, shotA2);
    // the row's own chip reaches the app's check, in the place the app keeps it
    await p.evaluate(() => { const b = document.getElementById('vpOldCopyCheck16097'); if (b) b.click(); });
    let said = '';
    const t1 = Date.now();
    /* Round 16196 (w3-storage sweep): 25 s was the guard's own deadline, not the app's. Measured on this box: the
       check answers "A new version is ready" at about 28-30 s, so the guard failed on its own timeout and read as an
       app defect. 60 s, with the answer still polled every 250 ms. */
    while (Date.now() - t1 < 60000) {
      said = await p.evaluate(() => {
        const m = document.getElementById('updateCheckMsg');
        const t = document.getElementById('vpToast');
        const help = document.getElementById('help');
        return JSON.stringify({
          msg: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : '',
          toast: t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
          expanded: !!(help && !help.classList.contains('sec-collapsed')),
        });
      });
      const o = JSON.parse(said);
      if ((o.msg === READY || o.toast.indexOf(READY) >= 0) && o.expanded) break;
      await p.waitForTimeout(250);
    }
    const o = JSON.parse(said);
    assert.ok(o.expanded, '(a) the row\'s chip opens Help, where the app keeps its check');
    assert.ok(o.msg === READY || o.toast.indexOf(READY) >= 0,
      '(a) the row\'s chip gets the app\'s own answer (msg: "' + o.msg + '", toast: "' + o.toast + '")');
    const shotB = path.join('/downloads', 'round16178-old-copy-check.png');
    await p.screenshot({ path: shotB, fullPage: false }); shots.push(shotB);
    console.log('(a) PASS - the old-copy signal is on the page with Help collapsed, and its chip reaches the check');
    await ctx.close();

    // (b) control: the same build is deployed, so nothing is said
    deployed = false;
    ({ ctx, p } = await boot(browser, origin));
    await p.waitForTimeout(12000);
    const calm = await rowState(p);
    assert.ok(calm.present, '(b) the row exists on a page that has no reason to use it');
    assert.ok(!calm.visible, '(b) a page running the deployed build says nothing about an old copy');
    assert.equal(calm.whyText, '', '(b) and the line inside Help stays empty too');
    const shotC = path.join('/downloads', 'round16178-old-copy-calm.png');
    await p.screenshot({ path: shotC, fullPage: false }); shots.push(shotC);
    console.log('(b) PASS - with the same build deployed nothing is said');
    await ctx.close();
    console.log('screenshots ' + shots.join(' '));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
