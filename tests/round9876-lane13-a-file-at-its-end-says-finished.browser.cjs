// Run with: node tests/round9876-lane13-a-file-at-its-end-says-finished.browser.cjs
//
// Round 9876 (lane 13): a file at its end says it finished, however it got there.
//
// The card's state comes from the element's own events. A file played to its end fires "pause" and then "ended", and the
// ended path sets the state to "none" - measured. A file dragged to the very end while paused fires "ended" with no
// "pause" of its own, so the only thing that had ever written the state for it was the pause, and the card said
// "paused" about a file whose `ended` is true. Two routes to the same state, two different readings on the lock screen.
//
// Measured before this round, both with `ended: true` and `paused: true`, at the file's duration: played to the end reads
// "none", dragged to the end reads "paused".
const assert = require('node:assert/strict');
const fx = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  const state = () => p.evaluate(() => navigator.mediaSession.playbackState);
  const video = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { ended: v.ended, paused: v.paused, t: v.currentTime, d: v.duration };
  });

  await p.locator('#lpFile').setInputFiles(fx());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(2000);
  assert.equal(await state(), 'playing', 'the file is playing');

  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(800);
  assert.equal(await state(), 'paused', 'stopped in the middle it says paused');

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = v.duration; });
  await p.waitForTimeout(1500);
  const atEnd = await video();
  assert.equal(atEnd.ended, true, 'the file is at its end');
  assert.equal(await state(), 'none', 'so the card says it finished, not that it is paused');

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 11.4; return v.play().catch(() => {}); });
  await p.waitForTimeout(2500);
  assert.equal((await video()).ended, true, 'the file reached its end by playing');
  assert.equal(await state(), 'none', 'and reads the same either way');

  assert.deepEqual(errors, []);
  console.log('PASS a file at its end reads "none" whether it was played there or dragged there, and a file paused mid-way still reads "paused".');
}).catch((e) => { console.error(e); process.exitCode = 1; });
