// GUARD-BUDGET: 180 s - five cases, each its own browser and its own https origin, and three of them reload twice (break
// the copy, then read the banner). Measured while writing it: about 20-25 s a case.
// Round 13303 (worker 14): the banner names the bundle that did not start, and repairs the copy from the banner.
//
// A saved copy missing a bundle puts up the startup banner: "Part of the app did not start. Your lists and settings are
// safe." Round 9222 made the banner collect exactly which app-* bundles never set their flag, and it named none of them.
// Its actions were a Reload that serves the same broken copy, and after one try a pointer to Help - which may not render
// at all when a bundle is the dead part. So the banner knew the answer, could not say it, and offered two doors that do
// not open. It now names the file and repairs the copy itself, with one message to the worker, which is alive even when
// the page's own bundles are not.
//
// The broken copy here is made the way it happens on a device: the copy was whole, then one bundle went missing from the
// cache and the server no longer serves it. Nothing is faked in the page - the bundle really fails to load, the banner
// really runs, and the repair really fetches a whole copy from the worker.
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
const bundle = (indexHtml.match(/app-\d+\.[0-9a-f]{6,}\.js/) || [])[0];
if (!bundle) throw new Error('the page names no app-*.js bundle, so this guard cannot break one');
const BUNDLE = '/' + bundle;

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13303-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const state = { missing: null };   // the one path the server refuses, or null
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (state.missing && p === state.missing) { res.statusCode = 404; res.end(); return; }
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow' });
  const refuse = (p) => { state.missing = p; };
  const heal = () => { state.missing = null; };
  try {
    await fn({ origin, ctx, refuse, heal });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

// The language goes in as an argument: addInitScript serialises the function, so a captured variable arrives undefined.
const prefs = (lang) => {
  try {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  } catch (e) {}
};

const openApp = async (origin, ctx, lang) => {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(prefs, lang || 'en');
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  return { page, errors };
};

// The device's own cache loses one bundle. The worker keeps serving everything else from it.
const dropFromCache = (page, p) => page.evaluate(async (target) => {
  const keys = await caches.keys();
  let gone = 0;
  for (const k of keys) {
    if (k.indexOf('vp-shell-') !== 0) continue;
    const c = await caches.open(k);
    if (await c.delete(target)) gone++;
  }
  return gone;
}, p);

const banner = (page) => page.evaluate(() => {
  const bar = document.getElementById('vpBootWarn325');
  const line = document.getElementById('vpBootMissing13303');
  const fix = document.getElementById('vpBootFix13303');
  const say = document.getElementById('vpBootSay13303');
  return {
    up: !!bar,
    text: bar ? String(bar.textContent || '') : null,
    missing: line ? String(line.textContent || '').trim() : null,
    fix: fix ? String(fix.textContent || '').trim() : null,
    fixDisabled: fix ? !!fix.disabled : null,
    say: say ? String(say.textContent || '').trim() : null,
    started: window.__vpMainOk325 === true,
  };
});

const waitBanner = (page) => page.waitForSelector('#vpBootWarn325', { timeout: 20000 });

// The state the repair exists for: the banner's Reload has been pressed once for this tab and the copy is still broken.
// That is what the banner itself records, so the guard sets the same thing the Reload sets and nothing else.
const reloadTried = (page) => page.evaluate(() => { try { sessionStorage.setItem('vpBootReload325', '1'); } catch (e) {} });

(async () => {
  // ---- 1. a copy missing a bundle says which one ---------------------------------------------------------------------
  await withOrigin(async ({ origin, ctx, refuse }) => {
    const { page, errors } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    assert.equal(await dropFromCache(page, BUNDLE), 1, 'the bundle was in the saved copy before it went missing: ' + BUNDLE);
    refuse(BUNDLE);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitBanner(page);
    const b = await banner(page);
    assert.equal(b.up, true, 'the banner is up for a copy that cannot start');
    assert.equal(b.started, false, 'and the app really did not start: this is a broken copy, not a simulated one');
    assert.ok(b.missing && b.missing.indexOf(BUNDLE) >= 0, 'the banner names the file the saved page asks for and does not have: ' + JSON.stringify(b.missing));
    assert.ok(/^The saved page asks for a file this device does not have: /.test(String(b.missing)), 'in the app\u2019s own sentence for that state, from round 13206: ' + JSON.stringify(b.missing));
    assert.equal(b.fix, null, 'the first state still offers the Reload it always did, and not the repair: while the site is reachable a reload already brings the page back, so a second door beside it would be the same door twice');
    // No page-error assertion here on purpose: the bundle that did not start is where the page's own T and vpTrAdd
    // live, so every later inline block that calls them throws. That is the broken state this case exists to
    // reproduce, not a fault of the banner - the banner is the one part that still works, which is the whole point.
    console.log('1 names    : ' + JSON.stringify(b.missing));
    await page.close();
  });

  // ---- 2. the repair puts the app back, from the banner, with no Help and no working bundle ---------------------------
  await withOrigin(async ({ origin, ctx, refuse, heal }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    await dropFromCache(page, BUNDLE);
    refuse(BUNDLE);
    await reloadTried(page);          // the reload has been tried for this tab, so the banner offers the repair
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitBanner(page);
    assert.equal((await banner(page)).started, false, 'the app is broken before the repair');
    heal();                                    // the site is back: the bundle can be fetched again
    await page.evaluate(() => { const f = document.getElementById('vpBootFix13303'); if (f) f.click(); });
    // The banner reloads into the repaired copy on its own. The flag is set by the bundles themselves, so it can only be
    // true on a page whose bundle loaded.
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const after = await banner(page);
    assert.equal(after.started, true, 'after the repair the app started: the bundle it was missing is back');
    assert.equal(after.up, false, 'and the banner is gone, because nothing is broken any more');
    console.log('2 repaired : app started, banner gone');
    await page.close();
  });

  // ---- 3. a repair that cannot fetch says so and changes nothing ------------------------------------------------------
  await withOrigin(async ({ origin, ctx, refuse }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    await dropFromCache(page, BUNDLE);
    refuse(BUNDLE);                            // and it stays refused: the repair has nothing to fetch
    await reloadTried(page);          // the reload has been tried for this tab, so the banner offers the repair
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitBanner(page);
    await page.evaluate(() => { const f = document.getElementById('vpBootFix13303'); if (f) f.click(); });
    await page.waitForFunction(() => {
      const s = document.getElementById('vpBootSay13303');
      return s && String(s.textContent || '').length > 0;
    }, null, { timeout: 60000 });
    const b = await banner(page);
    assert.equal(b.say, 'Could not download a valid app copy. Your previous saved page was kept. Check the connection and try again.', 'a repair that fetched nothing says so in the app\u2019s own sentence for it: ' + JSON.stringify(b.say));
    assert.equal(b.up, true, 'and the banner stays, because the copy is still broken');
    assert.equal(b.started, false, 'the app is still not running: nothing was half-applied');
    assert.equal(b.fixDisabled, false, 'and the repair can be tried again rather than being left dead');
    console.log('3 refused  : ' + JSON.stringify(b.say.slice(0, 48)) + '...');
    await page.close();
  });

  // ---- 4. in Hindi the banner names the file and the repair in its own words -------------------------------------------
  // Compared against the app's own dictionary rather than against a copy typed here: the point of the banner's table is
  // that it carries the app's words verbatim, and a hand-typed Hindi string would prove only that two strings I wrote
  // match each other. The two sources are the sentence round 13206 wrote (in index.html) and the repair chip's label (in
  // the app's translation table).
  const appHiMissing = (() => {
    const m = /"The saved page asks for a file this device does not have: \{name\}\. Use Repair offline app\.": \["([^"]+)"/.exec(indexHtml);
    return m ? m[1].split('. ')[0] + '.' : null;   // the app's sentence keeps its full stop; the repair half is the chip
  })();
  const appHiRepair = (() => {
    const f = fs.readdirSync(root).filter((n) => /^app-1\.[0-9a-f]+\.js$/.test(n))[0];
    if (!f) return null;
    const m = /"Repair offline app": \["([^"]+)"/.exec(fs.readFileSync(path.join(root, f), 'utf8'));
    return m ? m[1] : null;
  })();
  await withOrigin(async ({ origin, ctx, refuse }) => {
    const { page } = await openApp(origin, ctx, 'hi');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    await dropFromCache(page, BUNDLE);
    refuse(BUNDLE);
    await reloadTried(page);          // the reload has been tried for this tab, so the banner offers the repair
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitBanner(page);
    const b = await banner(page);
    assert.ok(appHiMissing, 'the app\u2019s own Hindi sentence for a missing file is findable in index.html');
    assert.equal(b.missing, appHiMissing.replace('{name}', BUNDLE), 'the Hindi line is the app\u2019s own sentence, word for word: ' + JSON.stringify([b.missing, appHiMissing.replace('{name}', BUNDLE)]));
    assert.ok(appHiRepair, 'the app\u2019s own Hindi for the repair chip is findable in its dictionary');
    assert.equal(b.fix, appHiRepair, 'and the repair chip carries the app\u2019s own word: ' + JSON.stringify([b.fix, appHiRepair]));
    console.log('4 hindi    : ' + JSON.stringify(b.fix) + ' | ' + JSON.stringify(String(b.missing).slice(0, 40)));
    await page.close();
  });

  // ---- 5. a whole copy shows no banner at all -------------------------------------------------------------------------
  await withOrigin(async ({ origin, ctx }) => {
    const { page } = await openApp(origin, ctx, 'en');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 });
    await page.waitForTimeout(4000);           // the banner is raised 2.5 s after load; give it longer than that
    const b = await banner(page);
    assert.equal(b.up, false, 'a whole copy says nothing at all - the banner is for a copy that cannot start: ' + JSON.stringify(b.text));
    assert.equal(b.started, true, 'and the app is running');
    console.log('5 healthy  : no banner, app running');
    await page.close();
  });

  console.log('round 13303: the banner names the bundle that did not start, and repairs the copy');
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });
