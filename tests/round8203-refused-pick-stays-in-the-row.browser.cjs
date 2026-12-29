// Round 8203: a refused subtitle pick left the row looking untouched.
//
// The own-subtitle row refused a file with a toast only, and the toast is gone in a couple of
// seconds - the row's status line still read "Subtitles file stays in this tab only - nothing is
// uploaded.", which says nothing about the attempt. The <track> row keeps the same refusal in its
// own status line, so this row does now too: the reason stays until the next pick or a file that
// loads, and the static hint comes back when the row is idle again.
// Mutation check: drop the refusal line from the too-large branch and this pin goes red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const big = '/tmp/round8203-big.vtt';
  const lines = ['WEBVTT', ''];
  for (let i = 0; i < 9000; i++) {
    const t = i * 0.5;
    const f = (x) => '00:' + String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(Math.floor(x % 60)).padStart(2, '0') + '.' + String(Math.round((x % 1) * 1000)).padStart(3, '0');
    lines.push(f(t) + ' --> ' + f(t + 0.4), 'Line ' + i + ' with filler text to grow the file', '');
  }
  fs.writeFileSync(big, lines.join('\n'));
  assert.ok(fs.statSync(big).size > 600 * 1024, 'the fixture is over the cap: ' + fs.statSync(big).size);

  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(400);
  const row = () => p.evaluate(() => ({
    msg: document.getElementById('subMsg314').textContent,
    chips: ['subOff314', 'subLineBtn316', 'subSaveBtn316', 'subReset314'].map((id) => document.getElementById(id).hidden),
  }));
  const before = await row();
  assert.match(before.msg, /stays in this tab only/, 'the row starts on its static hint: ' + JSON.stringify(before.msg));

  await p.locator('#subFile314').setInputFiles(big);
  await p.waitForTimeout(3200);
  const after = await row();
  assert.match(after.msg, /too large for subtitles \(600 KB max\)/, 'the reason is still in the row after the toast is gone: ' + JSON.stringify(after.msg));
  assert.deepEqual(after.chips, [true, true, true, true], 'and no loaded-file chip appeared: ' + JSON.stringify(after.chips));

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  const loaded = await row();
  assert.match(loaded.msg, /Subtitles loaded: round6010-hindi\.vtt/, 'a good file replaces the refusal: ' + JSON.stringify(loaded.msg));
  assert.deepEqual(loaded.chips, [false, false, false, false], 'and the loaded-file chips come back: ' + JSON.stringify(loaded.chips));

  assert.deepEqual(errors, []);
  console.log('PASS a refused subtitle pick stays in the row, with no loaded-file chips');
}).catch((e) => { console.error(e); process.exitCode = 1; });
