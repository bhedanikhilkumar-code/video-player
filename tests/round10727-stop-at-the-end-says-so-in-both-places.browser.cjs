// Round 10727 (w12, timers lane): "Stop at end of video" promises one thing in two places - the sleep card's chip and
// the mini player's chip, which reads the card's own aria-pressed. The promise is that playback stops when this video
// ends and the card says so; the second promise is that both chips say the same thing, because a person reading the
// mini player's chip cannot see the card's.
// Measured on the tip with a local file playing: pressing the card's chip turns the card's chip to "Will stop at end of
// video" and the mini player's to the same words, the file ending leaves it paused, and the label says the timer
// stopped it.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10727-stop-at-the-end-says-so-in-both-places.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  await pick([files[0], files[1]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  const seen = () => p.evaluate(() => {
    const card = document.getElementById('sleepEndBtn');
    const mini = document.getElementById('miniEnd474');
    const v = document.querySelector('#lpVideo');
    return {
      card: card ? card.textContent : null,
      mini: mini ? mini.textContent : null,
      miniPressed: mini ? mini.getAttribute('aria-pressed') : null,
      label: (document.getElementById('sleepLabel') || {}).textContent || '',
      paused: v.paused
    };
  });

  const before = await seen();
  assert.match(before.card, /Stop at end of video/, 'the card offers it (' + before.card + ')');

  await p.evaluate(() => document.getElementById('sleepEndBtn').click());
  await p.waitForTimeout(300);
  const armed = await seen();
  assert.match(armed.card, /Will stop at end of video/, 'the card says it will (' + armed.card + ')');
  assert.match(armed.mini, /Will stop at end of video/, 'and the mini player says the same (' + armed.mini + ')');
  assert.equal(armed.miniPressed, 'true', 'and the mini player is pressed (' + armed.miniPressed + ')');

  // the file is ended the way the browser ends one - played out to its last fraction of a second - rather than by
  // dispatching 'ended' at an element that is still playing, which is a state the media element never reports
  const srcBefore = await p.evaluate(() => (document.querySelector('#lpVideo').currentSrc || '').slice(-12));
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = Math.max(0, v.duration - 0.25); v.play(); });
  await p.waitForTimeout(2500);
  const after = await seen();
  const srcAfter = await p.evaluate(() => (document.querySelector('#lpVideo').currentSrc || '').slice(-12));
  assert.match(after.label, /Stopped at the end of the video \(sleep timer\)/, 'the card says the timer stopped it (' + after.label + ')');
  assert.equal(after.paused, true, 'and playback is stopped (' + JSON.stringify(after) + ')');
  assert.equal(srcAfter, srcBefore, 'and the next file in the queue did not take over (' + srcBefore + ' -> ' + srcAfter + ')');

  console.log('PASS stop at the end of the video stops it, and both chips say so');
});
