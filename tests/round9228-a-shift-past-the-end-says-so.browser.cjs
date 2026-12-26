// Round 9228: a timing shift that pushes every line past the end of the video says so.
//
// The sync row already names the cues a shift pushes off the front ("Cues removed before the start"), but nothing
// about the other end. Hold the +5 s chip far enough and every line lands after the video ends: the captions stop
// appearing and the row went on saying only how far the timing had moved, so the silence looked like a fault.
//
// The test shifts a real file far past the end of a thirty second video, requires the row to name what happened,
// and then shifts back to zero and requires the sentence to go away.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9228-'));
  const file = path.join(dir, 'short.vtt');
  fs.writeFileSync(file, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nfirst\n\n00:00:05.000 --> 00:00:06.000\nsecond\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.setInputFiles('#lpSubFile', file);
  await p.waitForTimeout(1400);
  const note = () => p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');

  const before = await note();
  assert.ok(!/after the video ends/i.test(before), 'at zero the row says nothing about the end (' + JSON.stringify(before) + ')');

  for (let i = 0; i < 12; i++) { await p.evaluate(() => document.getElementById('lpSubPlus5').click()); await p.waitForTimeout(80); }
  const shifted = await note();
  assert.ok(/after the video ends/i.test(shifted), 'a shift past the end is named (' + JSON.stringify(shifted) + ')');
  assert.ok(/\b2 lines\b/.test(shifted), 'and counts the lines it pushed off (' + JSON.stringify(shifted) + ')');

  await p.evaluate(() => document.getElementById('lpSubSyncReset').click());
  await p.waitForTimeout(500);
  const back = await note();
  assert.ok(!/after the video ends/i.test(back), 'and the sentence goes away when the timing returns to zero (' + JSON.stringify(back) + ')');
  console.log('PASS ' + JSON.stringify(shifted));
});
