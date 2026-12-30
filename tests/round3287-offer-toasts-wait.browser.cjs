// Round 3287: the Battery-saver (round 216) and Data-saver (round 215) one-time offers
// fire on timers (6 s and 5.5 s) and, unlike the Low-end offer after round 3286, did not
// wait for a live toast - on the phones they target they could replace an important note
// (a storage-full "Could not save" warning, say) before it was read. Both offers must
// wait a showing toast out and still appear afterwards.
// Run with Playwright and local Chrome: node tests/round3287-offer-toasts-wait.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function newPage(browser) {
  const page = await browser.newPage();
  page._errors = [];
  page.on('pageerror', e => page._errors.push(e.message));
  await page.route('**/*', route => route.request().url().startsWith('http://localhost:8472') ? route.continue() : route.abort());
  return page;
}
(async () => {
  await new Promise(r => server.listen(8472, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    // A: Data-saver offer (5.5 s timer, navigator.connection.saveData).
    {
      const page = await newPage(browser);
      await page.addInitScript(() => {
        if (location.hostname !== 'localhost') return;
        try { Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) }); } catch (e) {}
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, battHinted: true }));
      });
      await page.goto('http://localhost:8472');
      await page.waitForFunction(() => window.__vpMainOk325 === true);
      await page.evaluate(() => window.toast('Keep me', 30000));
      await sleep(7000); // the 5.5 s offer fire plus margin
      assert.match(await page.locator('#vpToast').textContent(), /Keep me/); // FAILS without the fix
      await page.evaluate(() => document.getElementById('vpToast').classList.remove('show'));
      await page.waitForFunction(() => (document.getElementById('vpToast').textContent || '').indexOf("Data Saver is on") >= 0, null, { timeout: 9000 });
      assert.deepEqual(page._errors, []);
      await page.close();
      console.log('A: Data-saver offer waits for a live toast, then still appears.');
    }
    // B: Battery-saver offer (6 s timer, getBattery level <= 20% and not charging).
    {
      const page = await newPage(browser);
      await page.addInitScript(() => {
        if (location.hostname !== 'localhost') return;
        try { Object.defineProperty(navigator, 'getBattery', { value: () => Promise.resolve({ level: 0.1, charging: false, addEventListener: function () {} }) }); } catch (e) {}
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, dsHinted: true }));
      });
      await page.goto('http://localhost:8472');
      await page.waitForFunction(() => window.__vpMainOk325 === true);
      await page.evaluate(() => window.toast('Keep me', 30000));
      await sleep(7500); // the 6 s offer check plus margin
      assert.match(await page.locator('#vpToast').textContent(), /Keep me/); // FAILS without the fix
      await page.evaluate(() => document.getElementById('vpToast').classList.remove('show'));
      await page.waitForFunction(() => (document.getElementById('vpToast').textContent || '').indexOf('turn on Battery saver') >= 0, null, { timeout: 9000 });
      assert.deepEqual(page._errors, []);
      await page.close();
      console.log('B: Battery-saver offer waits for a live toast, then still appears.');
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
