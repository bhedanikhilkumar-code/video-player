/* Round 8105 (w2): the own-subtitle row's save chip always named its file "subtitles-corrected.srt",
   so a second save at a different shift replaced the first in the Downloads folder and the two
   timings could not be compared - the same defect round 5532 fixed for the .vtt save chip, missed
   here. Measured on the tree before the fix: saving at -0.5 s and then at +1.0 s offered the same
   name both times. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8105.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8105');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);
  await p.waitForFunction(() => {
    const b = document.getElementById('lpSubMinus05'), v = document.getElementById('lpSubSyncVal');
    if (!b || !v) return false;
    const before = v.textContent;
    b.click();
    const moved = v.textContent !== before;
    if (moved) document.getElementById('lpSubSyncReset').click();
    return moved;
  }, null, { timeout: 10000 });

  const saveName = () => new Promise((resolve) => {
    p.once('download', (d) => resolve(d.suggestedFilename()));
    setTimeout(() => resolve(null), 4000);
    p.click('#subSaveBtn316').catch(() => {});
  });

  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F6');
  await p.waitForTimeout(300);
  const first = await saveName();
  assert.equal(first, 'subtitles-corrected-minus-0.5s.srt', 'the name carries the half-second shift: ' + first);

  await p.keyboard.press('F8');
  await p.waitForTimeout(200);
  await p.keyboard.press('F7');
  await p.waitForTimeout(200);
  await p.keyboard.press('F7');
  await p.waitForTimeout(300);
  const second = await saveName();
  assert.equal(second, 'subtitles-corrected-plus-1.0s.srt', 'and a second shift saves under its own name: ' + second);
  assert.notEqual(first, second, 'so two corrections do not replace each other');

  console.log('Round 8105 corrected srt name: each saved correction keeps its own file name');
});
