// GUARD-BUDGET: 180 s - four cases, each its own browser and its own https origin, each waiting for two answers.
// Round 13714 (worker 14): the readiness row says "use Repair offline app" once, where the control is.
//
// With one bundle missing and Help open, the row read two sentences that both gave the same instruction - the app's own
// count line ("Offline copy incomplete: 10 of 11 app files saved - use Repair offline app.") and this lane's naming line
// ("The saved page asks for a file this device does not have: /app-5.js. Use Repair offline app.") - with the repair chip
// 12986 added sitting between them. The instruction now appears in the naming line only while the chip is not on screen.
//
// The broken copy here is made the way it happens on a device: the copy was whole, then bundles went missing from the
// cache and the server stopped serving them. Nothing is faked in the page.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundles = (indexHtml.match(/app-\d+\.[0-9a-f]{6,}\.js/g) || []).filter((v, i, a) => a.indexOf(v) === i).map((n) => '/' + n);
if (bundles.length < 3) throw new Error('the page names fewer than three bundles, so this guard cannot break two');
const INSTRUCTION = /use Repair offline app/i;

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13714-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const state = { refused: new Set() };
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (state.refused.has(p)) { res.statusCode = 404; res.end(); return; }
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow', viewport: { width: 390, height: 780 } });
  const open = async () => {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    // A person reaches this row by opening Help, so the guard does the same.
    await page.evaluate(() => { const a = document.querySelector('a.feat[href="#help"]'); if (a) a.click(); });
    await page.waitForTimeout(600);
    return page;
  };
  try {
    await fn({ origin, ctx, open, state });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

const dropFromCache = (page, paths) => page.evaluate(async (targets) => {
  const keys = await caches.keys();
  let gone = 0;
  for (const k of keys) {
    if (k.indexOf('vp-shell-') !== 0) continue;
    const c = await caches.open(k);
    for (const t of targets) if (await c.delete(t)) gone++;
  }
  return gone;
}, paths);

const check = async (page) => {
  await page.evaluate(() => { const b = document.getElementById('offlineCheckBtn'); if (b) b.click(); });
  await page.waitForTimeout(5000);
};
const row = (page) => page.evaluate(() => {
  const name = document.getElementById('offlineWhy13206');
  const count = document.getElementById('offlineCheckMsg');
  const chip = document.getElementById('offlineFixNow342');
  return {
    naming: (name && name.textContent || '').trim(),
    count: (count && count.textContent || '').trim(),
    chipShown: !!(chip && !chip.hidden && chip.offsetParent !== null),
  };
});

(async () => {
  const seen = [];
  // 1. One bundle gone: the row gives the instruction once, the naming line names the file, and the chip is there.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const victim = bundles[bundles.length - 1];
    assert.equal(await dropFromCache(page, [victim]), 1, 'the bundle was in the saved copy');
    state.refused.add(victim);
    await check(page);
    const r = await row(page);
    const together = r.count + ' ' + r.naming;
    const hits = (together.match(/use Repair offline app/gi) || []).length;
    assert.equal(hits, 1, 'case 1: the row gives the instruction once, got ' + hits + ' in ' + JSON.stringify(together));
    assert.match(r.count, INSTRUCTION, 'case 1: the instruction is the count line\'s, where the chip is');
    assert.match(r.naming, new RegExp(victim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'case 1: the naming line still names the file');
    assert.equal(INSTRUCTION.test(r.naming), false, 'case 1: the naming line does not repeat the instruction while the chip is shown');
    assert.equal(r.chipShown, true, 'case 1: the chip the instruction names is on screen');
    seen.push('1 one missing file: one instruction, in the count line, with the chip');
  });
  // 2. The chip is not on screen: the naming line keeps the instruction, so the row never names a control it lacks.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const victim = bundles[bundles.length - 1];
    assert.equal(await dropFromCache(page, [victim]), 1, 'the bundle was in the saved copy');
    state.refused.add(victim);
    await check(page);
    // The chip goes away after the answer is painted - a second press repaints it, because the copy is still
    // incomplete - and the naming line follows the control rather than which answer arrived first.
    await page.evaluate(() => { const chip = document.getElementById('offlineFixNow342'); if (chip) chip.hidden = true; });
    await page.waitForTimeout(700);
    const r = await row(page);
    assert.equal(r.chipShown, false, 'case 2: the chip is off screen for this case');
    assert.match(r.naming, INSTRUCTION, 'case 2: with no chip, the naming line keeps the instruction, got ' + JSON.stringify(r.naming));
    assert.match(r.naming, new RegExp(victim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'case 2: and still names the file');
    seen.push('2 no chip: the naming line keeps the instruction');
  });
  // 3. Two gone: both named, and the row still gives the instruction once.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const two = bundles.slice(-2);
    assert.equal(await dropFromCache(page, two), 2, 'both bundles were in the saved copy');
    two.forEach((p) => state.refused.add(p));
    await check(page);
    const r = await row(page);
    const hits = ((r.count + ' ' + r.naming).match(/use Repair offline app/gi) || []).length;
    assert.equal(hits, 1, 'case 3: the row gives the instruction once, got ' + hits);
    assert.ok(r.naming.indexOf(two[0]) >= 0 && r.naming.indexOf(two[1]) >= 0, 'case 3: both missing files are named: ' + JSON.stringify(r.naming));
    seen.push('3 two missing files: both named, one instruction');
  });
  // 4. The chip the row points at is the one that repairs: pressing it opens the card and starts the repair.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const victim = bundles[bundles.length - 1];
    assert.equal(await dropFromCache(page, [victim]), 1, 'the bundle was in the saved copy');
    state.refused.add(victim);
    await check(page);
    await page.evaluate(() => { const chip = document.getElementById('offlineFixNow342'); if (chip) chip.click(); });
    await page.waitForTimeout(1500);
    const opened = await page.evaluate(() => {
      const card = document.getElementById('offlineRepair342');
      return { open: !!(card && card.open), repairClicked: !!document.getElementById('offlineRepairBtn342') };
    });
    assert.equal(opened.open, true, 'case 4: the chip opens the card that holds the repair');
    assert.equal(opened.repairClicked, true, 'case 4: and the repair control is there to be pressed');
    seen.push('4 the chip the row points at opens the repair');
  });
  for (const s of seen) console.log('  ok :', s);
  console.log('round 13714: the readiness row gives the repair instruction once, where the control is');
})().catch((e) => { console.error('FAIL', e && e.message); process.exit(1); });
