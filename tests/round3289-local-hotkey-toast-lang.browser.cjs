// Round 3289: the local-file hotkey toasts for O (repeat file), H (key help),
// E (time left) and I (info on an audio file) were toasted as raw English strings,
// skipping T() - pressing O on a Hindi or Gujarati phone read "Repeat file: on"
// while tapping the same button (round 88, lpLoopFileBtn) read "फ़ाइल दोहराएँ: चालू".
// The translations already sat in TR_MSG (rounds 3682/3683) for two of them; the
// keys must use them, and "Left: " needed its own entry (not "Left", which is the
// direction). Run with Playwright and local Chrome:
// node tests/round3289-local-hotkey-toast-lang.browser.cjs
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8473, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8473') ? route.continue() : route.abort());
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', lowFxHinted: true, battHinted: true, dsHinted: true }));
    });
    await page.goto('http://localhost:8473');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => lpVideo.readyState >= 2);
    const toastText = () => page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    // O toggles repeat on the file: the toast must be the Hindi entry, not raw English.
    await page.keyboard.press('o');
    await page.waitForTimeout(250);
    assert.match(await toastText(), /फ़ाइल दोहराएँ: चालू/); // FAILS without the fix (raw "Repeat file: on")
    // H lists the keys: the Hindi entry exists at round 3683 but the toast never used it.
    await page.keyboard.press('h');
    await page.waitForTimeout(250);
    assert.match(await toastText(), /कीज़:/); // FAILS without the fix (raw "Keys: ...")
    // E announces the time left: needs the new "Left: " entry (बाक़ी = remaining).
    await page.keyboard.press('e');
    await page.waitForTimeout(250);
    assert.match(await toastText(), /^बाक़ी: \d/); // FAILS without the fix (raw "Left: ...")
    // I on an audio-only file says "Audio": the entry exists (round 48522) but was unused.
    await page.keyboard.press('i');
    await page.waitForTimeout(250);
    assert.match(await toastText(), /ऑडियो/); // FAILS without the fix (raw "Audio")
    assert.deepEqual(errors, []);
    console.log('PASS local-file hotkey toasts O/H/E/I speak the picked language');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
