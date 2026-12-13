// Round 9380: the loudness match's target and clamp are pinned, and the reason is recorded next to them.
//
// By decision, not by oversight: 0.06 is a conservative target (under-serving a quiet recording beats lifting the noise
// floor of a bad one) and the 0.4-2 clamp stops the app doing something dramatic to a file it does not understand. This
// drives both ends - a very quiet recording must not be lifted past 2x, a loud one must not be pushed below 0.4x - and
// reads the source to require that the reasoning still sits beside the numbers, so the next person to touch the clamp
// meets the argument that put it there.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const gainFor = async (file) => {
    await p.setInputFiles('#lpFile', __dirname + '/' + file);
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      const b = document.getElementById('lpLoudBtn');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      const v = document.getElementById('lpVideo');
      v.muted = false; v.volume = 1; v.currentTime = 1;
      return v.play();
    }).catch(() => {});
    await p.waitForTimeout(2600);
    const g = await p.evaluate(() => Math.round((window.__lpNode ? window.__lpNode.gain.value : -1) * 1000) / 1000);
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    return g;
  };

  const quiet = await gainFor('round9380-quiet-recording.mp4');
  assert.ok(quiet > 1, 'a very quiet recording is lifted (' + quiet + ')');
  assert.ok(quiet <= 2.02, 'but never past 2x - the clamp holds (' + quiet + ')');

  const loud = await gainFor('round9380-loud-recording.mp4');
  assert.ok(loud < 1, 'a loud recording is softened (' + loud + ')');
  assert.ok(loud >= 0.38, 'but never below 0.4x - the clamp holds (' + loud + ')');

  // The argument lives with the numbers.
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const i = html.indexOf('var want = 0.06 / r;');
  assert.ok(i > 0, 'the target is where the test expects it');
  const above = html.slice(Math.max(0, i - 1400), i);
  assert.match(above, /by decision|deliberate/i, 'the comment above the target says it is a decision');
  assert.match(above, /noise floor/i, 'and names what lifting a bad recording would do');
  assert.match(above, /0\.4-2 clamp/i, 'and covers the clamp, not only the target');

  console.log('Round 9380: quiet recording ' + quiet + 'x, loud recording ' + loud + 'x, both inside the clamp, and the reason is written beside it');
  process.exit(0);
});
