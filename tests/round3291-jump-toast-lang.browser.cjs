// Round 3291: more local-file button toasts that stayed English on a translated
// phone: the Jump-to-percent buttons (17 steps), Jump to the middle / a quarter /
// three quarters / near the end, Restart file ("Back at the start") and Reset
// sound ("Sound back to normal") all called T() with literal keys that have no
// TR_MSG entry - the button labels translate through the I18N table, the
// confirmations did not. The percent steps now share a "Jump to {n} percent"
// template (wording matched to the I18N labels) and the named jumps, restart,
// sound reset and the unreadable-subtitles note got their own entries.
// Run with Playwright and local Chrome:
// node tests/round3291-jump-toast-lang.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8475, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8475') ? route.continue() : route.abort());
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', lowFxHinted: true, battHinted: true, dsHinted: true }));
    });
    await page.goto('http://localhost:8475');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => lpVideo.readyState >= 2);
    const toastText = () => page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    await page.locator('#lpJump20Btn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^20 प्रतिशत पर जाएँ/); // FAILS without the fix (raw "Jump to 20 percent")
    await page.locator('#lpMidBtn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^बीच में जाएँ/); // FAILS without the fix (raw "Jump to the middle")
    await page.locator('#lpRestartBtn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^वापस शुरुआत पर/); // FAILS without the fix (raw "Back at the start")
    await page.locator('#lpSoundResetBtn').click();
    await page.waitForTimeout(200);
    assert.match(await toastText(), /^आवाज़ सामान्य पर वापस/); // FAILS without the fix (raw "Sound back to normal")
    assert.deepEqual(errors, []);
    console.log('PASS local jump/restart/sound-reset toasts follow the picked language');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
