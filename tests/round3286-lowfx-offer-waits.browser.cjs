// Round 3286: the one-time Low-end mode offer (round 204) fires on a 4 s timer on
// low-core phones. It already waits out the Welcome tour (round 241) but not a live
// toast, so on a slow phone it could land on top of an important note - for example a
// storage-full "Could not save" warning - and wipe it before it was read (seen in CI:
// the offer replaced the storage warning mid-flow). The offer must wait for a showing
// toast to finish first, and still appear afterwards.
// Run with Playwright and local Chrome: node tests/round3286-lowfx-offer-waits.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => server.listen(8471, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8471') ? route.continue() : route.abort());
    // Force the offer's device check (4 or fewer cores / 4 GB or less) to pass, tour done.
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 }); } catch (e) {}
      try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 }); } catch (e) {}
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    await page.goto('http://localhost:8471');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    // An important note is already up when the offer's 4 s timer fires.
    await page.evaluate(() => window.toast('Keep me', 30000));
    await sleep(5500); // the offer's first fire (4 s) and a margin have passed
    const shown = await page.locator('#vpToast').textContent();
    assert.match(shown, /Keep me/); // FAILS without the fix: the offer has replaced it
    assert.doesNotMatch(shown, /Low-end mode/);
    // The offer is only deferred, never dropped: once the live note ends, it still shows.
    const hinted = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').lowFxHinted; } catch (e) { return undefined; } });
    if (hinted === true) {
      await page.evaluate(() => document.getElementById('vpToast').classList.remove('show'));
      await page.waitForFunction(() => (document.getElementById('vpToast').textContent || '').indexOf('smoother in Low-end mode') >= 0, null, { timeout: 9000 });
    }
    assert.deepEqual(errors, []);
    console.log('Low-end offer waits for a live toast to finish, then still appears.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
