// Round 8802: the E key's "Left:" line reads the player's clock, so a file past an hour stops reading "Left: 61:40".
//
// The line is built from its own copy of the minute arithmetic rather than from the clock every other surface asks
// (rounds 8815, 8816, 8819 moved the copy chips, the loop card and the chapter list onto it). A copy is only right
// for files under an hour, which is why the harness's own 35 second file never showed it. The fixture here is 3700s
// long, built in the test because no other file in the suite can reach the hour.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8802-'));
  const file = path.join(dir, 'Hour.mp4');
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=navy:s=160x90:r=1',
    '-t', '3700', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'stillimage', '-crf', '51', '-g', '600', '-y', file]);
  const buffer = fs.readFileSync(file);
  await pick([{ name: 'Hour.mp4', mimeType: 'video/mp4', buffer }]);
  await p.waitForTimeout(400);
  const dur = await p.evaluate(() => document.querySelector('#lpVideo').duration);
  assert.ok(dur > 3600, `the fixture really is longer than an hour (${dur})`);

  await p.keyboard.press('e');
  await p.waitForTimeout(300);
  const said = await p.evaluate(() => { const t = document.querySelector('#vpToast'); return t ? (t.textContent || '').trim() : ''; });
  assert.doesNotMatch(said, /61:40/, `the left line does not read 61:40: "${said}"`);
  assert.match(said, /1:01:40/, `it reads the hour the way every other clock in the player does: "${said}"`);

  assert.deepEqual(errors, []);
  console.log('PASS round 8802: the E key reads a file past an hour as 1:01:40 left, not 61:40');
});
