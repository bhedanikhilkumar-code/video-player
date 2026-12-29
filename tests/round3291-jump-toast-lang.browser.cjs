// Round 3291: the local-file jump toasts follow the picked language - and this guard now waits for them instead of sleeping.
//
// Round 3291 wrote this guard when the jump toasts called T() with literal keys and stayed English on a Hindi phone. Its four
// checks slept 200 ms after each click and read whatever the toast said. That is wrong for a toast that queues behind the one
// before it: measured on 2026-12-27 at a9281b036, the restart sentence arrives about 360 ms after the click, so the guard read
// the middle chip's sentence ("बीच में जाएँ") and called it a failure - on the base, on w8's two shas, on every tree.
//
// The app was right the whole time: Restart file sets the playhead to 0 and says "वापस शुरुआत पर". What this pins now is the
// fact rather than the moment - which chip was pressed, where the playhead went, and what the toast said - and it waits for
// the sentence instead of sleeping for a fixed 200 ms.
//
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
  await new Promise(r => server.listen(8478, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8478') ? route.continue() : route.abort());
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', lowFxHinted: true, battHinted: true, dsHinted: true }));
    });
    await page.goto('http://localhost:8478');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await page.waitForFunction(() => lpVideo.readyState >= 2);

    const toastNow = () => page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    const state = () => page.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return { at: v ? v.currentTime : -1, len: v && isFinite(v.duration) ? v.duration : 0, toast: (document.getElementById('vpToast') || {}).textContent || '' };
    });
    // Wait for the sentence, not for a fixed number of milliseconds: a toast that queues behind the one before it arrives when
    // the one before it is done, and the guard has no business deciding when that is.
    const waitToast = async (re, what) => {
      try {
        await page.waitForFunction((src) => new RegExp(src).test((document.getElementById('vpToast') || {}).textContent || ''), re.source, { timeout: 6000 });
      } catch (e) {
        throw new Error(what + ': the toast never said ' + re + '; it said ' + JSON.stringify(await toastNow()));
      }
    };
    const at = async (what) => { const s = await state(); assert.ok(s.len > 0, what + ': the file has a length to jump inside: ' + JSON.stringify(s)); return s; };

    // Jump to 20 percent: the chip is #lpJump20Btn, it lands near a fifth of the file, and it says so in Hindi.
    await page.locator('#lpJump20Btn').click();
    await waitToast(/^20 प्रतिशत पर जाएँ/, 'the 20 percent chip');
    let s = await at('20 percent');
    assert.ok(Math.abs(s.at / s.len - 0.20) < 0.05, 'the 20 percent chip lands at a fifth of the file: ' + JSON.stringify({ at: s.at, len: s.len }));

    // Jump to the middle: #lpMidBtn, half the file.
    await page.locator('#lpMidBtn').click();
    await waitToast(/^बीच में जाएँ/, 'the middle chip');
    s = await at('middle');
    assert.ok(Math.abs(s.at / s.len - 0.5) < 0.08, 'the middle chip lands at half the file: ' + JSON.stringify({ at: s.at, len: s.len }));

    // Restart file: #lpRestartBtn, back to zero. This is the one that was called red for two days: the sentence is right and
    // arrives late, behind the middle chip's toast.
    await page.locator('#lpRestartBtn').click();
    await waitToast(/^वापस शुरुआत पर/, 'the restart chip');
    s = await at('restart');
    assert.ok(s.at < 0.5, 'restart puts the playhead back at the start, not where it was: ' + JSON.stringify({ at: s.at, len: s.len }));

    // Reset sound: #lpSoundResetBtn, and the sound is back to normal afterwards.
    await page.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.volume = 0.3; v.muted = true; } });
    await page.locator('#lpSoundResetBtn').click();
    await waitToast(/^आवाज़ सामान्य पर वापस/, 'the sound reset chip');
    const sound = await page.evaluate(() => { const v = document.getElementById('lpVideo'); return { volume: v ? v.volume : -1, muted: v ? v.muted : null }; });
    assert.equal(sound.muted, false, 'a sound reset unmutes: ' + JSON.stringify(sound));
    assert.ok(Math.abs(sound.volume - 1) < 0.01, 'and puts the volume back to full: ' + JSON.stringify(sound));

    assert.deepEqual(errors, []);
    console.log('PASS jump 20 / middle / restart / sound reset: each chip lands where it says in Hindi, and restart returns to 0 (' + JSON.stringify(s) + ')');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
