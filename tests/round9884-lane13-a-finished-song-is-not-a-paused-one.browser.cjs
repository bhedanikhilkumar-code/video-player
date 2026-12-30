// Run with: node tests/round9884-lane13-a-finished-song-is-not-a-paused-one.browser.cjs
//
// Round 9884 (lane 13): a song that has finished is not a song that is paused.
//
// The full-screen surface reads its state from the player's paused flag, so a file that reached its end read "Paused" -
// while the app's own rule, settled for the lock screen in rounds 9872 and 9876, is that a finished file reads "none".
// Measured: at the end of a two second file the surface said "Paused" and the lock screen said "none".
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(700);

  const st = () => p.evaluate(() => ({
    state: document.getElementById('lpAudioFsState').textContent,
    toggle: document.getElementById('lpAudioFsToggle').textContent,
    ended: document.getElementById('lpVideo').ended,
    media: navigator.mediaSession.playbackState
  }));

  assert.equal((await st()).state, 'Playing', 'while it plays the surface says so');

  await p.waitForFunction(() => document.getElementById('lpVideo').ended, null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const e = await st();
  assert.equal(e.media, 'none', 'the lock screen reads a finished file as none');
  assert.equal(e.state, 'Ended', 'so the surface says the song ended, not that it is paused');
  assert.equal(e.toggle, 'Play', 'and offers to play it again');

  assert.deepEqual(errors, []);
  console.log('PASS a finished song reads Ended on the surface, the same reading the lock screen gives it.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
