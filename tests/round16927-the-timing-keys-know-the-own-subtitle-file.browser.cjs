// Round 16927 (w11): __vpNoSubs13997 only knows the video's <track>, and a local file's subtitle file is the app's own
// overlay. So with a subtitle file loaded and on screen, F6, F7, F8 and F9 all refused with "Subtitle timing needs a
// subtitle file." and moved nothing, while the own row beside them was live and its chips moved the timing. Measured on
// the base with a local file and a one-cue .srt: own row visible, __vpNoSubs13997() answering "This file has no
// subtitles...", F7 leaving the readout at 0.0 s. C and Y were taught the same lesson in 8141 and 9325.
// GUARD-BUDGET: 120 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16927-the-timing-keys-know-the-own-subtitle-file.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const SHORT = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const SRT = '/tmp/round16927-own.srt';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const dismiss = async () => {
    await p.evaluate(() => { const b = document.querySelector('#lp360 .lp360-pick[data-lg="en"]'); if (b && b.getClientRects().length) b.click(); });
    await p.waitForTimeout(400);
  };
  const fresh = async (withOwnSubs) => {
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await dismiss();
    await p.setInputFiles('#lpFile', [SHORT]);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
    await p.waitForTimeout(500);
    if (withOwnSubs) {
      await p.setInputFiles('#subFile314', SRT);
      await p.waitForTimeout(1000);
    }
  };
  const row = () => p.evaluate(() => ({
    val: ((document.getElementById('lpSubSyncVal') || {}).textContent || '').trim(),
    msg: ((document.getElementById('lpSubSyncMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));

  fs.writeFileSync(SRT, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');

  // 1. With the app's own subtitle file loaded, F7 moves the timing.
  await fresh(true);
  const prem = await p.evaluate(() => {
    const own = document.getElementById('subOff314');
    return { ownShown: !!(own && !own.hidden), track: !!document.querySelector('#lpVideo track') };
  });
  assert.ok(prem.ownShown && !prem.track, 'premise: the subtitle file is the app own overlay - ' + JSON.stringify(prem));
  await p.keyboard.press('F7');
  // Round 17128 (w11): both reads came after a fixed 700 ms sleep, so a loaded box could read the row before the app
  // had answered and call a working key broken. Each read waits for the row to carry an answer, with an 8 s ceiling.
  await p.waitForFunction(() => /shifted by|needs a subtitle/.test(((document.getElementById('lpSubSyncMsg') || {}).textContent || '') + ((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 });
  const shifted = await row();
  assert.equal(shifted.val, '+0.5 s', 'F7 moves the timing with the own subtitle file loaded - got ' + JSON.stringify(shifted));
  assert.match(shifted.msg, /shifted by \+0\.5 s/, 'and the row says so - got ' + JSON.stringify(shifted.msg));

  // 2. Negative: with no subtitle file at all the keys still refuse with their own sentence.
  await fresh(false);
  await p.keyboard.press('F7');
  await p.waitForFunction(() => /shifted by|needs a subtitle/.test(((document.getElementById('lpSubSyncMsg') || {}).textContent || '') + ((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 });
  const refused = await row();
  assert.equal(refused.val, '0.0 s', 'with no subtitle file the timing stays at zero - got ' + JSON.stringify(refused));
  assert.match(refused.toast, /Subtitle timing needs a subtitle file/, 'and the key says what it needs - got ' + JSON.stringify(refused.toast));
  assert.deepEqual(errors, []);
  console.log('round16927: the timing keys know the app own subtitle file');
});
