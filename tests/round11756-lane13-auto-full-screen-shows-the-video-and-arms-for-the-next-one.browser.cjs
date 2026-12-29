// Run with: node tests/round11756-lane13-auto-full-screen-shows-the-video-and-arms-for-the-next-one.browser.cjs
//
// Round 11756 (lane 13): "Full screen when a video starts" does what it says for a local file - it puts the file's own
// surface on the screen, and it arms again for the next video.
//
// The setting's own sentence is "New videos open in full screen. If you leave full screen, it stays off until the next
// video." Measured with the setting on and a local video playing: the element it put full screen was #frameBox, the
// YouTube frame box the local player does not live in, so the screen showed the frame's placeholder while the video
// stayed windowed; and after leaving full screen once, the next local file played windowed as well, because only a new
// YouTube id ever re-armed it.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const pref = await p.evaluate(() => {
    const c = document.getElementById('autoFsChk289');
    if (!c) return { found: false };
    c.click();
    let v = null;
    try { v = JSON.parse(localStorage.getItem('vp-prefs.v1') || 'null').autoFs289; } catch (e) {}
    return { found: true, v };
  });
  assert.equal(pref.found, true, 'the setting exists on this page');
  assert.equal(pref.v, true, 'the setting is on, saved by its own checkbox');

  async function open(name) {
    const pay = video(); pay.name = name;
    await p.locator('#lpFile').setInputFiles(pay);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 20000 });
  }
  const state = () => p.evaluate(() => {
    const fe = document.fullscreenElement, v = document.getElementById('lpVideo');
    return { fs: fe && fe.id, holdsVideo: !!(fe && fe.contains(v)), playing: !v.paused };
  });

  // The first video: the file's own surface, with the picture on it.
  await open('First.mp4');
  await p.locator('#lpPlayPauseBtn').click();
  await p.waitForTimeout(1200);
  const first = await state();
  assert.equal(first.playing, true, 'the file is playing, which is what the setting acts on');
  assert.equal(first.fs, 'lpFullWrap', 'the full screen is the local file\'s own surface: ' + first.fs);
  assert.equal(first.holdsVideo, true, 'and the video is on it');

  // Leaving full screen is "not now" for this video: a pause and a play of the same file does not reopen it.
  await p.evaluate(() => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
  await p.waitForTimeout(600);
  assert.equal((await state()).fs, null, 'full screen was left');
  await p.locator('#lpPlayPauseBtn').click();
  await p.waitForTimeout(400);
  await p.locator('#lpPlayPauseBtn').click();
  await p.waitForTimeout(1000);
  const resumed = await state();
  assert.equal(resumed.playing, true, 'the same file plays again');
  assert.equal(resumed.fs, null, 'and it stays windowed, because leaving full screen was "not now": ' + resumed.fs);

  // ...but it arms again for the next video, which is the other half of the sentence.
  await open('Second.mp4');
  await p.locator('#lpPlayPauseBtn').click();
  await p.waitForTimeout(1200);
  const second = await state();
  assert.equal(second.playing, true, 'the next file plays');
  assert.equal(second.fs, 'lpFullWrap', 'the next video opens in full screen again: ' + second.fs);
  assert.equal(second.holdsVideo, true, 'and the picture is on that screen');

  // The control that proves the setting is what does this: off, the same file opens windowed.
  await p.evaluate(() => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
  await p.evaluate(() => document.getElementById('autoFsChk289').click());
  await p.waitForTimeout(400);
  const off = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || 'null').autoFs289);
  assert.equal(off, false, 'the setting is off');
  await open('Third.mp4');
  await p.locator('#lpPlayPauseBtn').click();
  await p.waitForTimeout(1000);
  const third = await state();
  assert.equal(third.playing, true, 'the third file plays');
  assert.equal(third.fs, null, 'with the setting off nothing goes full screen: ' + third.fs);

  assert.deepEqual(errors, []);
  console.log('PASS a local video opens on its own surface in full screen, and the next one arms again.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
