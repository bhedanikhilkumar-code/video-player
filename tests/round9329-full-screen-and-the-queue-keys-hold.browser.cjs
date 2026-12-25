// Round 9329: the last three open-file rows of the shortcut sheet - F full screen, N next in queue, P previous.
//
//   sc5 "M: mute, F: full screen, R: loop on / off, N: next in queue"   (M and R are round 9323's)
//   sc15 "P: previous in queue"
//
// The queue keys are read from what the player actually loaded (its current source changes) and from the queue's own
// edge state (Next disabled on the last file, Previous disabled on the first), not from a key having "done something".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9329-'));
  const files = ['one.mp4', 'two.mp4', 'three.mp4'].map((n) => path.join(dir, n));
  for (const f of files) fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), f);
  await p.setInputFiles('#lpFile', files);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.waitForTimeout(600);

  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(700);
  };
  const state = () => p.evaluate(() => ({
    src: (document.getElementById('lpVideo').currentSrc || '').slice(-16),
    fullscreen: document.fullscreenElement ? document.fullscreenElement.id : null,
    nextOff: document.getElementById('lpNext').disabled,
    prevOff: document.getElementById('lpPrev').disabled,
  }));

  const start = await state();
  assert.equal(start.prevOff, true, 'the first file has nothing before it');
  assert.equal(start.nextOff, false, 'and something after it');

  // sc5 "N: next in queue"
  await press('n');
  const one = await state();
  assert.notEqual(one.src, start.src, 'N loaded the next file');
  assert.equal(one.prevOff, false, 'and the queue now has something before it');
  await press('n');
  const two = await state();
  assert.notEqual(two.src, one.src, 'N again loaded the third file');
  assert.equal(two.nextOff, true, 'and Next is at the end of the queue');

  // sc15 "P: previous in queue"
  await press('p');
  const back = await state();
  assert.notEqual(back.src, two.src, 'P went back to the file before');
  assert.equal(back.nextOff, false, 'and Next is offered again');

  // sc5 "F: full screen"
  assert.equal(back.fullscreen, null, 'not in full screen before the key');
  await press('f');
  const fsOn = await state();
  assert.equal(fsOn.fullscreen, 'lpFullWrap', 'F put the player in full screen (' + fsOn.fullscreen + ')');
  await press('f');
  const fsOff = await state();
  assert.equal(fsOff.fullscreen, null, 'F again left full screen');

  console.log('Round 9329: N walked the queue to its end, P walked back, F entered full screen on lpFullWrap and left it');
  process.exit(0);
});
