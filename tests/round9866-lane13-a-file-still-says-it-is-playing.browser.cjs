// Run with: node tests/round9866-lane13-a-file-still-says-it-is-playing.browser.cjs
//
// Round 9866 (lane 13): a file that is playing says so on the lock screen.
//
// Round 9865 made a link tell the card whether it was playing, and cleared the state when a local file took the card
// over. The clear ran on the page's own "a local file is playing" event, which the file dispatches at the END of
// claiming the session - after it has set the state to "playing" - so every file play ended with the card reading
// "none". Measured with the video fixture open and playing: the card carried the file's name, artist and artwork and
// playbackState read "none", and it still read "none" after a picture-in-picture round trip.
//
// This is the other half of 9865's rule: the takeover clears the state the LINK set, and never the state the file has
// just set for itself.
const assert = require('node:assert/strict');
const fx = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(fx());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 15000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(2500);

  const state = () => p.evaluate(() => navigator.mediaSession.playbackState);
  const card = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.title : null; });

  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').paused), false, 'the file is playing');
  assert.equal(await card(), 'Quiet-map demo.mp4', 'and it is on the card');
  assert.equal(await state(), 'playing', 'so the card is told it is playing');

  // the OS window closes and the file keeps playing in the page
  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForTimeout(1500);
  await p.evaluate(() => { if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); });
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').paused), false, 'the file is still playing');
  assert.equal(await state(), 'playing', 'and the card still says so after the picture-in-picture window closes');

  assert.deepEqual(errors, []);
  console.log('PASS a playing file tells the card it is playing, and keeps saying so after a picture-in-picture round trip.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
