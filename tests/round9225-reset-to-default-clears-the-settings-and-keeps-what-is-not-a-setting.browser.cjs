// Run with: node tests/round9225-reset-to-default-clears-the-settings-and-keeps-what-is-not-a-setting.browser.cjs
//
// Reset all settings promises a long list - volume, speed, loop, theme, language, queue modes, the sleep timer, saver
// and downloader choices, list sort orders, fade, focus and mini player choices - and promises to keep the person's
// lists, history and stats. Two source guards read its KEYS list (tests/round9203 and round8130), but nothing ever ran
// the control and looked at storage afterwards. This does, and it is written against the one instrument that cannot
// fool itself:
//
//   - the stores are seeded ONCE per tab, behind a sessionStorage flag, so the reload the reset ends with cannot
//     re-seed them. A seed that runs on every navigation makes a working reset look broken: the keys come back with the
//     seeded values and the reader concludes nothing was cleared. That mistake cost this lane a false alarm already.
//   - every Storage.removeItem call is recorded in sessionStorage, so the evidence is a list of removed keys rather
//     than an absence.
//   - the number of navigations is counted, because the reset body ends in location.reload(): if the page never
//     reloaded, the body never ran, whatever the stores look like.
//   - a store that is NOT in KEYS is seeded too, and must survive - that half catches a reset that clears too much.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8623;
const SEEDED = ['vp-tour.v1', 'vp-keymap.v1', 'vp-queue-modes.v1'];   // in the reset's KEYS list
const KEPT_STORE = 'vp-library.v1';                                   // not a setting: the person's lists
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      try { sessionStorage.setItem('navs', String(Number(sessionStorage.getItem('navs') || '0') + 1)); } catch (e) {}
      try {
        const orig = Storage.prototype.removeItem;
        Storage.prototype.removeItem = function (k) {
          try { const a = JSON.parse(sessionStorage.getItem('rm') || '[]'); a.push(k); sessionStorage.setItem('rm', JSON.stringify(a)); } catch (e) {}
          return orig.call(this, k);
        };
      } catch (e) {}
      try {
        if (!sessionStorage.getItem('seeded')) {
          sessionStorage.setItem('seeded', '1');
          localStorage.setItem('vp-tour.v1', 'SEED-TOUR');
          localStorage.setItem('vp-keymap.v1', 'SEED-KEYMAP');
          localStorage.setItem('vp-queue-modes.v1', 'SEED-QM');
          localStorage.setItem('vp-library.v1', 'SEED-LIBRARY');
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        }
      } catch (e) {}
    });
    const p = await context.newPage();
    p.on('dialog', async (d) => { await d.accept(); });
    await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);

    // The premise: the stores are seeded and the control is reachable through its own disclosure.
    const before = await p.evaluate(({ seeded, kept }) => ({
      navs: Number(sessionStorage.getItem('navs') || '0'),
      seeded: seeded.map((k) => [k, localStorage.getItem(k)]),
      kept: localStorage.getItem(kept),
      resetBtnBox: (() => { const b = document.getElementById('resetAllBtn'); const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()
    }), { seeded: SEEDED, kept: KEPT_STORE });
    assert.equal(before.navs, 1, 'the premise holds: this is the first navigation');
    assert.deepEqual(before.seeded.map((s) => s[1]), ['SEED-TOUR', 'SEED-KEYMAP', 'SEED-QM'], 'the premise holds: the settings stores are seeded');
    assert.equal(before.kept, 'SEED-LIBRARY', 'the premise holds: the store outside the reset is seeded');

    await p.locator('#help .sec-toggle').click({ timeout: 10000 });
    await p.locator('#resetAllBtn').click({ timeout: 10000 });
    await p.waitForSelector('.vp-ask-card', { state: 'visible', timeout: 10000 });
    await p.locator('.vp-ask-card button', { hasText: /^OK$/ }).first().click({ timeout: 10000 });

    // The body ends in location.reload(); wait for the second navigation, then for the app to settle.
    await p.waitForFunction(() => Number(sessionStorage.getItem('navs') || '0') >= 2, null, { timeout: 30000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    const after = await p.evaluate(({ seeded, kept }) => ({
      navs: Number(sessionStorage.getItem('navs') || '0'),
      removed: JSON.parse(sessionStorage.getItem('rm') || '[]'),
      seeded: seeded.map((k) => [k, localStorage.getItem(k)]),
      kept: localStorage.getItem(kept)
    }), { seeded: SEEDED, kept: KEPT_STORE });

    assert.ok(after.navs >= 2, 'the reset reloaded the page, so its body ran (navigations: ' + after.navs + ')');
    for (const k of SEEDED) {
      assert.ok(after.removed.includes(k), 'the reset removed ' + k + ' (removed ' + after.removed.length + ' stores)');
    }
    assert.deepEqual(after.seeded.map((s) => s[1]), [null, null, null], 'the seeded settings are gone after the reset: ' + JSON.stringify(after.seeded));
    assert.equal(after.kept, 'SEED-LIBRARY', 'the store outside the reset survived: ' + KEPT_STORE + ' = ' + JSON.stringify(after.kept));

    console.log('ok: ' + after.removed.length + ' stores removed in one reload, the three seeded settings gone, ' + KEPT_STORE + ' kept');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
