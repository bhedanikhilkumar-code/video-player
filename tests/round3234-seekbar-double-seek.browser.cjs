// The local seek slider handled ArrowLeft/Right itself (5s) AND let the event
// bubble to the document-level playback keys (seekStep preference, 10s by
// default): one press on the focused bar jumped 15 seconds. The bar now takes
// the seek itself, with the same step and Shift fine-step as the global keys.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick();
  await p.evaluate(() => { lpVideo.currentTime = 20; document.getElementById('lpSeekBar').focus(); });
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(200);
  const t1 = await p.evaluate(() => lpVideo.currentTime);
  assert.ok(Math.abs(t1 - 10) < 0.5, 'one ArrowLeft is one 10s step, not ' + (20 - t1) + 's');
  await p.keyboard.down('Shift');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.up('Shift');
  await p.waitForTimeout(200);
  const t2 = await p.evaluate(() => lpVideo.currentTime);
  assert.ok(Math.abs(t2 - 11) < 0.5, 'Shift+ArrowRight is one 1s step, got ' + t2);
  console.log('PASS focused seek bar seeks once per arrow press');
}).catch(e => { console.error(e); process.exitCode = 1; });
