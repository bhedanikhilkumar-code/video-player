// The elapsed/time-left toggle's own key handler used to let Space bubble to the
// document-level playback keys, so one press toggled the display AND paused the
// video. Its keys now stay on the label.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick(); // local file active, so the global Space handler would act
  const before = await p.evaluate(() => ({
    pressed: document.getElementById('timeLabel').getAttribute('aria-pressed'),
    paused: lpVideo.paused,
  }));
  // The label sits in the YouTube controls, hidden while a local file plays, so
  // drive the key directly instead of focusing it.
  await p.evaluate(() => document.getElementById('timeLabel')
    .dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })));
  await p.waitForTimeout(200);
  const after = await p.evaluate(() => ({
    pressed: document.getElementById('timeLabel').getAttribute('aria-pressed'),
    paused: lpVideo.paused,
  }));
  assert.notEqual(after.pressed, before.pressed, 'Space toggles the display');
  assert.equal(after.paused, before.paused, 'Space does not reach the play/pause keys');
  console.log('PASS time label toggles from the keyboard without touching playback');
}).catch(e => { console.error(e); process.exitCode = 1; });
