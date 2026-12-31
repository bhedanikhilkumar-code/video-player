// Run with: node tests/round11753-lane13-a-link-taking-over-closes-the-local-files-floating-window.browser.cjs
//
// Round 11753 (lane 13): a link taking the player over closes the local file's floating window.
//
// Measured: a local video floating in PiP, then a YouTube link opened - the local file paused and the lock screen card
// switched to the link, while the floating window stayed open showing the paused local video. The OS was showing one video
// while the app played another. Round 9852 settled this for full screen (the surface that belongs to one video ends when
// another takes over); this is the same rule for the floating window.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const fake = require('./fake-saved-video.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(600);
  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForFunction(() => !!document.pictureInPictureElement, null, { timeout: 10000 });

  // a link takes the player over
  await fake({ p, duration: 60, start: 0, id: 'dQw4w9WgXcQ' });
  await p.waitForTimeout(2500);

  const s = await p.evaluate(() => ({
    inPip: !!document.pictureInPictureElement,
    localPaused: document.getElementById('lpVideo').paused,
    card: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null
  }));
  assert.equal(s.card, 'fixture video', 'the link is the one the app is playing: ' + s.card);
  assert.equal(s.localPaused, true, 'and the local file it replaced is paused');
  assert.equal(s.inPip, false, 'so the local file is not still floating in its own window');

  assert.deepEqual(errors, []);
  console.log('PASS a link taking the player over closes the local file floating window.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
