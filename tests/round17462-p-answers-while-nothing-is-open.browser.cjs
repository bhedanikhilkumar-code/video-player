// GUARD-BUDGET: 120 s
// Round 17462 (w6): P reaches the Previous button while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so P was a
// dead key before a video starts. Measured at 390x844 with nothing playing and an empty queue: pressing P did nothing at
// all, while the Previous button beside it answers "No previous video in queue order." P is the key that clicks Previous,
// so it clicks it there too now, and what it does with a queue of rows is what the button does.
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
  await p.keyboard.press('p');
  const seen = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    mode: ((document.getElementById('queueModeMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));
  await p.waitForFunction(() => /No previous video in queue order\./.test(((document.getElementById('vpToast') || {}).textContent || '') + ' ' + ((document.getElementById('queueModeMsg') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const said = await seen();
  assert.match(said.toast + ' ' + said.mode, /No previous video in queue order\./, 'P answers while nothing is open, with the line the Previous button uses (' + JSON.stringify(said) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS P answers while nothing is open, with the Previous button\'s own line');
});
