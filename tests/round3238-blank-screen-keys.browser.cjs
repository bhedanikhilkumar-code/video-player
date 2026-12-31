// The blank-screen blanket is a div with role=button, but it only answered taps
// and Escape: Space or Enter on it did nothing on the overlay itself and bubbled
// to the document-level playback keys, toggling play/pause behind the black
// screen. A keyboard press now wakes the screen like a tap does.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick(); // blanket requires a local file; document keys would act on it
  const pausedBefore = await p.evaluate(() => lpVideo.paused);
  await p.evaluate(() => document.getElementById('lpBlankBtn305').click());
  await p.waitForSelector('#vpBlank305');
  await p.evaluate(() => document.getElementById('vpBlank305')
    .dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })));
  await p.waitForTimeout(300);
  assert.equal(await p.locator('#vpBlank305').count(), 0, 'Space wakes the screen like a tap');
  assert.equal(await p.evaluate(() => lpVideo.paused), pausedBefore, 'Space did not reach play/pause');
  console.log('PASS blank-screen blanket wakes on Space without touching playback');
}).catch(e => { console.error(e); process.exitCode = 1; });
