// The local seek bar advertises role=slider, whose keyboard contract makes
// ArrowUp/ArrowDown the same as ArrowRight/ArrowLeft. It handled only the
// horizontal pair, so a vertical press fell through to the document-level
// volume keys: the user aimed at the position and got the volume instead.
// Vertical arrows now seek too, and stay off the volume keys.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick();
  await p.evaluate(() => { lpVideo.currentTime = 15; });
  const before = await p.evaluate(() => ({ t: lpVideo.currentTime, vol: lpVideo.volume }));
  await p.locator('#lpSeekBar').focus();
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(200);
  const afterDown = await p.evaluate(() => ({ t: lpVideo.currentTime, vol: lpVideo.volume }));
  assert.ok(afterDown.t < before.t, 'ArrowDown seeks backwards on the seek bar');
  assert.equal(afterDown.vol, before.vol, 'ArrowDown did not touch the volume');
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(200);
  const afterUp = await p.evaluate(() => ({ t: lpVideo.currentTime, vol: lpVideo.volume }));
  assert.ok(afterUp.t > afterDown.t, 'ArrowUp seeks forwards on the seek bar');
  assert.equal(afterUp.vol, before.vol, 'ArrowUp did not touch the volume');
  console.log('PASS seek bar vertical arrows seek without touching the volume');
}).catch(e => { console.error(e); process.exitCode = 1; });
