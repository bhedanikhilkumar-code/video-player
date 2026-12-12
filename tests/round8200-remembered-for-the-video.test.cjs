// Round 8200: the reminder under the sync row named the wrong thing.
//
// The subtitle timing correction is stored per video, not per file - load a second subtitle
// file for the same video and the shift is still there. The reminder said "(Remembered for this
// file.)", which tells the person the correction belongs to the file they just picked and that
// another file would start clean. It says "(Remembered for this video.)" now, the same wording
// the video-memory note already uses.
// Mutation check: put the old sentence back and this pin goes red.
const assert = require('node:assert/strict');
const path = require('path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(400);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(700);
  await p.keyboard.press('F7');
  await p.waitForTimeout(200);
  await p.keyboard.press('F7');
  await p.waitForTimeout(300);
  const before = await p.evaluate(() => document.getElementById('lpSubSyncMsg').textContent);
  assert.match(before, /\+1\.0 s/, 'the shift is on the row before the second file: ' + JSON.stringify(before));

  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => ({
    msg: document.getElementById('lpSubSyncMsg').textContent,
    val: document.getElementById('lpSubSyncVal').textContent,
    loaded: document.getElementById('lpSubMsg').textContent,
  }));
  assert.match(after.loaded, /round6010-hindi\.vtt/, 'the second file really loaded: ' + JSON.stringify(after.loaded));
  assert.equal(after.val, '+1.0 s', 'the shift is still applied to the new file: ' + JSON.stringify(after.val));
  assert.ok(!/for this file/i.test(after.msg), 'the reminder does not blame the file: ' + JSON.stringify(after.msg));
  assert.match(after.msg, /Remembered for this video\./, 'the reminder names the video: ' + JSON.stringify(after.msg));
  assert.deepEqual(errors, []);
  console.log('PASS the timing reminder names the video: ' + after.msg);
}).catch((e) => { console.error(e); process.exitCode = 1; });
