// Round 9717 (w2): round 9714 made the stored Speed setting the default for a local file. This pins the other
// half of that decision: the opt-in per-file speed memory still wins over the default, because it is applied
// later, on the file's own metadata.
//
// Three measurements, in order: a file with no memory opens at the stored default; a second file with no memory
// also opens at the default after the first was changed; and reopening the first file comes back at the speed it
// was left at. The middle one is what makes the third mean something - without it, "reopening gives 2" could be
// the default rather than the memory.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.speed = 1.25;
    prefs.lpSpdMem299 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const open = async (file) => {
    await p.evaluate(() => {
      const t = document.getElementById('trTarget261');
      if (t) { t.value = 'local'; t.dispatchEvent(new Event('change')); }
    });
    await p.locator('#lpFile').setInputFiles(file);
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && v.currentSrc && v.readyState >= 1;
    }, null, { timeout: 20000 });
    await p.waitForTimeout(700);
    return p.evaluate(() => document.getElementById('lpVideo').playbackRate);
  };

  const A = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
  const B = path.resolve(__dirname, 'round9248-black-thirty-seconds.mp4');

  const first = await open(A);
  assert.ok(Math.abs(first - 1.25) < 0.001, 'a file with no memory opens at the stored default (got ' + first + ')');

  await p.evaluate(() => { document.getElementById('lpVideo').playbackRate = 2; });
  await p.waitForTimeout(500);

  const second = await open(B);
  assert.ok(Math.abs(second - 1.25) < 0.001, 'another file with no memory opens at the default (got ' + second + ')');

  const again = await open(A);
  assert.ok(Math.abs(again - 2) < 0.001, 'the remembered file wins over the default (got ' + again + ')');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
