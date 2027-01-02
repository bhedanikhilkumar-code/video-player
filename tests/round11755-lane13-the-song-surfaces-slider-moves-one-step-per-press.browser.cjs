// Run with: node tests/round11755-lane13-the-song-surfaces-slider-moves-one-step-per-press.browser.cjs
//
// Round 11755 (lane 13): one press on the song surface's slider moves one step, and the step is the one the person set.
//
// The song surface's seek bar (round 9883) took the arrow keys itself and moved a hardcoded five seconds, and it let
// the key carry on to the page's playback keys, which moved the person's own step on top of it. Measured with the
// step set to 30 s through the app's own chip: one ArrowRight on that bar moved the song 35 seconds, while the same
// press anywhere else moved 30. The player's other seek bar learned this in round 3517 - "the event must not bubble
// to the document-level playback keys, which used to seek a second time (one press jumped both steps)" - and this
// bar repeated it, and ignored the setting for its own half as well.
const assert = require('node:assert/strict');
function wav(sec, rate = 8000) {
  const n = sec * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  // The step is set the way a person sets it: the app's own chip for 30 seconds.
  const chip = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#dtSeekChips .chip')).find((c) => c.dataset.v === '30');
    if (!b) return { found: false };
    b.click();
    let st = null;
    try { st = JSON.parse(localStorage.getItem('vp-prefs.v1') || 'null').seekStep; } catch (e) {}
    return { found: true, st };
  });
  assert.equal(chip.found, true, 'the app offers a chip that sets the step to 30 s');
  assert.equal(chip.st, 30, 'the chip saved 30 s as the step');

  await p.locator('#lpFile').setInputFiles({ name: 'Song.wav', mimeType: 'audio/wav', buffer: wav(60) });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 50; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForFunction(() => document.getElementById('lpAudioFs').classList.contains('on'), null, { timeout: 8000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 10; });
  await p.waitForTimeout(250);

  async function press(key) {
    await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 10; });
    await p.waitForTimeout(120);
    const before = await p.evaluate(() => ({ t: document.getElementById('lpVideo').currentTime, vol: document.getElementById('lpVideo').volume }));
    await p.locator('#lpAudioFsBar').focus();
    await p.keyboard.press(key);
    await p.waitForTimeout(250);
    const after = await p.evaluate(() => ({ t: document.getElementById('lpVideo').currentTime, vol: document.getElementById('lpVideo').volume }));
    return { moved: Math.round((after.t - before.t) * 10) / 10, volumeChanged: Math.abs(after.vol - before.vol) > 0.001 };
  }

  const right = await press('ArrowRight');
  const up = await press('ArrowUp');
  const shiftRight = await press('Shift+ArrowRight');
  // The contrast: the same key with the bar not focused is the page's own step, and it must stay that step.
  await p.evaluate(() => { document.activeElement.blur(); document.getElementById('lpVideo').currentTime = 10; });
  await p.waitForTimeout(120);
  const g0 = await p.evaluate(() => document.getElementById('lpVideo').currentTime);
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(250);
  const g1 = await p.evaluate(() => document.getElementById('lpVideo').currentTime);
  const pageStep = Math.round((g1 - g0) * 10) / 10;

  assert.equal(pageStep, 30, 'the page\'s own arrow moves the step the person set: ' + pageStep);
  assert.equal(right.moved, 30, 'one press on the song surface\'s bar moves one step of 30 s, not two: ' + right.moved);
  assert.equal(up.moved, 30, 'the slider\'s up arrow is its right arrow, one step: ' + up.moved);
  assert.equal(up.volumeChanged, false, 'and aiming at the position does not change the volume instead');
  assert.equal(shiftRight.moved, 1, 'a shift press is the single second the rest of the app moves: ' + shiftRight.moved);
  assert.deepEqual(errors, []);
  console.log('PASS one press on the song surface\'s seek bar moves exactly the step the person set.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
