// Round 14592 (w5): "Reset sound" said the sound was back to normal and left the volume where it was.
// Round 84's chip puts the volume boost, the balance and the equalizer back and toasts "Sound back to normal", but the
// volume the volume chips set and the mute the mute chip sets are left alone: measured with a local file at 30% and
// muted, the chip toasts "Sound back to normal" while the file plays at 30% and stays muted. The chip's own words are
// the promise, so it puts the volume back to full and unmutes, and the mute chip follows.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const m = document.getElementById('lpMuteBtn');
    return {
      vol: Math.round(v.volume * 100) / 100,
      muted: v.muted,
      mutePressed: m.getAttribute('aria-pressed'),
      toast: (document.querySelector('.vp-toast-text3391') || {}).textContent || '',
    };
  });
  await pick([files[0]]);
  await p.waitForTimeout(500);
  await p.locator('#lpVol30Btn').click();
  await p.waitForTimeout(400);
  await p.locator('#lpMuteBtn').click();
  await p.waitForTimeout(400);
  const before = await state();
  assert.ok(Math.abs(before.vol - 0.3) < 0.001 && before.muted === true,
    'the file is at 30% and muted before the reset (' + JSON.stringify(before) + ')');
  await p.locator('#lpSoundResetBtn').click();
  await p.waitForTimeout(600);
  const after = await state();
  assert.ok(Math.abs(after.vol - 1) < 0.001, 'Reset sound puts the volume back to normal (' + JSON.stringify(after) + ')');
  assert.equal(after.muted, false, 'and the file is not muted any more (' + JSON.stringify(after) + ')');
  assert.equal(after.mutePressed, 'false', 'and the mute chip says so (' + JSON.stringify(after) + ')');
  assert.equal(after.toast, 'Sound back to normal', 'and the chip still says what it does (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS Reset sound puts the volume back to normal and unmutes, and the mute chip says so');
});
