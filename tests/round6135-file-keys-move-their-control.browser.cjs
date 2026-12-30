/* Round 6135 (w2): the shortcut sheet is a contract - it names a key and says what that key does. A
   key whose binding rots is invisible to every other test: round 5934 found F7 stepping the
   subtitles backwards because the sync chips were found by position and a new chip had slid them
   along. This presses the documented file-player keys with their preconditions built first and
   requires each one to move its own control.
   F6, F7 and F8 are not covered here: they press the subtitle-timing chips, which stay hidden until
   a subtitle file is loaded, and I could not load one through the harness - setInputFiles on the
   hidden #subFile314 produced no stored cues and no toast, so the chips never appeared. Saying so
   rather than shipping a version of those three that passes because the chips are hidden. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=6135');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 1; });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const state = () => p.evaluate(() => ({
    bal: Number((document.getElementById('lpBal') || {}).value),
    gain: Number((document.getElementById('lpGain') || {}).value),
    eq: [...document.querySelectorAll('#lpEqPresets .chip')].findIndex((c) => c.classList.contains('active')),
    size: [...document.querySelectorAll('#lpSubSizes .chip')].findIndex((c) => c.classList.contains('active')),
    sizeCount: document.querySelectorAll('#lpSubSizes .chip').length,
    eqCount: document.querySelectorAll('#lpEqPresets .chip').length,
  }));
  const prepare = () => p.evaluate(() => {
    const g = document.getElementById('lpGain'); if (g) { g.value = '150'; g.dispatchEvent(new Event('input', { bubbles: true })); }
    const b = document.getElementById('lpBal'); if (b) { b.value = '40'; b.dispatchEvent(new Event('input', { bubbles: true })); }
    const eq = document.querySelectorAll('#lpEqPresets .chip'); if (eq[2]) eq[2].click();
  });
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    const before = await state();
    await p.keyboard.press(k);
    await p.waitForTimeout(300);
    return [before, await state()];
  };

  // F10: the sheet says it puts the volume boost, the balance and the equalizer back to normal
  await prepare();
  let [b, a] = await press('F10');
  assert.notEqual(b.gain, 100, 'the gain was moved before F10: ' + b.gain);
  assert.notEqual(b.bal, 0, 'the balance was moved before F10: ' + b.bal);
  assert.equal(a.gain, 100, 'F10 puts the volume boost back: ' + a.gain);
  assert.equal(a.bal, 0, 'F10 puts the balance back: ' + a.bal);
  assert.equal(a.eq, 0, 'F10 puts the equalizer back to Flat: ' + a.eq);

  // F2: Flat
  await p.evaluate(() => { const eq = document.querySelectorAll('#lpEqPresets .chip'); if (eq[2]) eq[2].click(); });
  [b, a] = await press('F2');
  assert.equal(a.eq, 0, 'F2 selects Flat: ' + a.eq);

  // ? : the next sound preset
  [b, a] = await press('?');
  assert.equal(a.eq, (b.eq + 1) % b.eqCount, '? steps to the next preset: ' + b.eq + ' -> ' + a.eq);

  // F3 / F4: balance down and up by ten
  await p.evaluate(() => { const b2 = document.getElementById('lpBal'); if (b2) { b2.value = '0'; b2.dispatchEvent(new Event('input', { bubbles: true })); } });
  [b, a] = await press('F3');
  assert.equal(a.bal, b.bal - 10, 'F3 moves the balance down ten: ' + b.bal + ' -> ' + a.bal);
  [b, a] = await press('F4');
  assert.equal(a.bal, b.bal + 10, 'F4 moves the balance up ten: ' + b.bal + ' -> ' + a.bal);

  // Insert: the next subtitle size
  [b, a] = await press('Insert');
  assert.equal(a.size, (b.size + 1) % b.sizeCount, 'Insert steps to the next subtitle size: ' + b.size + ' -> ' + a.size);

  console.log('Round 6135 file keys: F10, F2, ?, F3, F4 and Insert each moved their own control');
});
