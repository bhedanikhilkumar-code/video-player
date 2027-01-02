// Run with: node tests/round9850-lane13-the-lock-screen-card-comes-back.browser.cjs
//
// Round 9850 (lane 13): the lock-screen card comes back when a link plays again.
//
// The app publishes a link's title, channel and thumbnail as media-session metadata when the video loads (round 273).
// Opening a local file takes the card over and pauses the link; closing the file releases the card. Measured before
// this round: pressing Play in the app then resumed the link - the app's own button read "Pause" - while
// navigator.mediaSession.metadata stayed null and playbackState stayed "none", so for the rest of the session the
// notification and the lock screen showed nothing for a video that was playing. Only reloading the link brought the
// card back, because the only publisher was the load event.
//
// The stub player (tests/yt-stub9886.cjs) mounts the player without YouTube; it proves what the app does with the
// player's messages and says nothing about what YouTube itself does.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  const card = () => p.evaluate(() => {
    const m = navigator.mediaSession && navigator.mediaSession.metadata;
    return {
      title: m ? m.title : null,
      artist: m ? m.artist : null,
      artwork: m ? m.artwork.length : 0,
      state: navigator.mediaSession ? navigator.mediaSession.playbackState : null,
      playBtn: (document.getElementById('playBtn') || {}).textContent,
    };
  });

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3500);
  const loaded = await card();
  assert.equal(loaded.title, 'Stub video', 'the link is on the lock-screen card when it loads');
  assert.ok(loaded.artwork > 0, 'with its thumbnail');

  // A local file takes the card over, and closing it releases the card.
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1500);
  assert.equal((await card()).title, 'owned-sqrt-fade-stereo.wav', 'the file is on the card while it plays');
  await p.locator('#lpClose').click({ timeout: 8000 });
  await p.waitForTimeout(1200);
  assert.equal((await card()).title, null, 'and the card is empty once the file is closed, because nothing plays then');

  // The link plays again from the app's own button: the card must come back with it.
  await p.locator('#playBtn').click({ timeout: 8000 });
  await p.waitForFunction(() => /Pause/.test((document.getElementById('playBtn') || {}).textContent || ''), null, { timeout: 15000 });
  await p.waitForTimeout(2500);
  const resumed = await card();
  assert.match(resumed.playBtn, /Pause/, 'the app really is playing the link again');
  assert.equal(resumed.title, 'Stub video', 'so the lock-screen card names the video again (card was: ' + JSON.stringify(resumed) + ')');
  assert.ok(resumed.artwork > 0, 'with its thumbnail, as it had when the video loaded');

  assert.deepEqual(errors, []);
  console.log('PASS the lock-screen card comes back when a link plays again: the link names itself on load, a local ' +
    'file takes the card and gives it back, and resuming the link puts its title and thumbnail back on it.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
