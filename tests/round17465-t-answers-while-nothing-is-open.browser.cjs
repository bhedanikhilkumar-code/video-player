// GUARD-BUDGET: 120 s
// Round 17465 (w6): T reaches the Cinema mode button while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so T was a
// dead key before a video starts. Measured at 390x844 with nothing playing: pressing T left the mode off (aria-pressed
// "false", no cinema-on class) and said nothing, while the Cinema mode button beside it turns the mode on and says
// "Cinema mode on - tap the dark area or press T to exit." T is the key that clicks that button, so it clicks it there
// too now.
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  const state = () => p.evaluate(() => ({
    on: document.documentElement.classList.contains('cinema-on'),
    pressed: (document.getElementById('cinemaBtn') || {}).getAttribute ? document.getElementById('cinemaBtn').getAttribute('aria-pressed') : null,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));
  const before = await state();
  assert.equal(before.on, false, 'cinema mode starts off (' + JSON.stringify(before) + ')');
  await p.keyboard.press('t');
  await p.waitForFunction(() => document.documentElement.classList.contains('cinema-on'), null, { timeout: 8000 }).catch(() => {});
  const after = await state();
  assert.equal(after.on, true, 'T turns cinema mode on while nothing is open (' + JSON.stringify(after) + ')');
  assert.equal(after.pressed, 'true', 'and the button says so (' + JSON.stringify(after) + ')');
  assert.match(after.toast, /Cinema mode on/, 'and the line says how to leave it (' + JSON.stringify(after.toast) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS T turns cinema mode on while nothing is open');
});
