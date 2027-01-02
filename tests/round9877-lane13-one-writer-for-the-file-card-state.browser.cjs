// Run with: node tests/round9877-lane13-one-writer-for-the-file-card-state.browser.cjs
//
// Round 9877 (lane 13): every route to the file's card state reads the same, because one function writes it.
//
// Rounds 9866, 9872, 9874 and 9876 each found one more place that wrote navigator.mediaSession.playbackState for a local
// file, each in its own way: the claim said "playing", the pause said "paused", the ended path said "none" in some
// branches only, and a seek to the end while paused said nothing at all. Every round fixed the route it found and left
// the next one to be found by a person. This is the durable fix: one writer, fed by the element.
//
// The matrix below is the acceptance test the four rounds earned - each route a person can take to the same state, all
// read the same way:
//   playing, paused in the middle, playing again, dragged to the end while paused, played to the end, and the source
//   closed. Anyone can re-run it against a future change to the file's session handling.
const assert = require('node:assert/strict');
const fx = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  const state = () => p.evaluate(() => navigator.mediaSession.playbackState);
  const vid = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { ended: v.ended, paused: v.paused, src: v.getAttribute('src'), t: v.currentTime, d: v.duration };
  });

  await p.locator('#lpFile').setInputFiles(fx());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(2000);
  assert.equal(await state(), 'playing', 'route 1, playing: the card says playing');

  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(800);
  assert.equal(await state(), 'paused', 'route 2, paused: the card says paused');

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 1; return v.play().catch(() => {}); });
  await p.waitForFunction(() => navigator.mediaSession.playbackState === 'playing', null, { timeout: 8000 }).catch((e) => { throw new Error('round9877-lane13-one-writer-for-the-file-card-state: the browser never reported the media session as playing within its timeout - the state this guard measures below is that playback state, so a timeout here is the finding, not a slow box: ' + e.message); });
  assert.equal(await state(), 'playing', 'route 3, playing again: the card says playing');

  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = v.duration; });
  await p.waitForTimeout(1500);
  assert.equal((await vid()).ended, true, 'route 4 reached the end');
  assert.equal(await state(), 'none', 'route 4, dragged to the end: the card says none');

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 11.4; return v.play().catch(() => {}); });
  await p.waitForTimeout(2500);
  assert.equal((await vid()).ended, true, 'route 5 reached the end by playing');
  assert.equal(await state(), 'none', 'route 5, played to the end: the card says none');

  await p.evaluate(() => { const b = document.getElementById('lpClose'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => !!navigator.mediaSession.metadata), false, 'route 6, closed: the card is cleared');
  assert.equal(await state(), 'none', 'route 6, closed: and the state is none');

  assert.deepEqual(errors, []);
  console.log('PASS all six routes to the file card state read the same: playing, paused, playing, none (dragged), none (played), none (closed).');
}).catch((e) => { console.error(e); process.exitCode = 1; });
