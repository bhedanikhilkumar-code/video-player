// Round 3290: the local-file seek buttons translate their LABELS through the I18N
// table (a Hindi phone reads "30 सेकंड पीछे"), but the TOAST on click called
// T("Back 30 seconds") - a literal key with no TR_MSG entry, so the confirmation
// came back in English for every step except 10 seconds (the only literal with an
// entry, from keyboard practice). 101 literal Back/Forward keys missed this way.
// The fix routes every one through the existing "Back {n} seconds" /
// "Forward {n} seconds" templates, the same strings the mini player already uses.
// Run with Playwright and local Chrome:
// node tests/round3290-seek-toast-lang.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8474, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8474') ? route.continue() : route.abort());
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', lowFxHinted: true, battHinted: true, dsHinted: true }));
    });
    await page.goto('http://localhost:8474');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => lpVideo.readyState >= 2);
    const toastText = () => page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    // The button label is already Hindi; the toast must match it.
    assert.match(await page.locator('#lpBack30Btn').textContent(), /सेकंड/);
    await page.locator('#lpBack30Btn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^30 सेकंड पीछे/); // FAILS without the fix (raw "Back 30 seconds")
    await page.locator('#lpFwd5Btn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^5 सेकंड आगे/); // FAILS without the fix (raw "Forward 5 seconds")
    // The 10-second pair already had literal entries - same translated text after the fix.
    await page.locator('#lpFwd10Btn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^10 सेकंड आगे/);
    assert.deepEqual(errors, []);
    console.log('PASS local seek-button toasts follow the button language');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
