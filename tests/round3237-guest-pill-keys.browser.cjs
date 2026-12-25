// The guest session's "hold to end" pill is a span acting as a button. Its key
// handler ended the session but let Space bubble to the document-level playback
// keys, which exempt only real buttons, so one press ended the session AND
// started or paused the video. The pill's keys now stay on the pill.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick(); // a local file is active, so the document Space key acts on it
  const pausedBefore = await p.evaluate(() => lpVideo.paused);
  await p.evaluate(() => document.getElementById('guestBtn339').click());
  await p.waitForSelector('.guestbar339 .gb-pill');
  await p.evaluate(() => document.querySelector('.guestbar339 .gb-pill')
    .dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })));
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.guestbar339').count(), 0, 'Space ended the guest session');
  assert.equal(await p.evaluate(() => lpVideo.paused), pausedBefore, 'Space did not reach play/pause');
  console.log('PASS guest pill keys end the session without touching playback');
}).catch(e => { console.error(e); process.exitCode = 1; });
