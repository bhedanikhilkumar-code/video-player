// Round 9468 (w2): "Subtitles on top" pins the own-subtitle line at 7% and wins over the position chips, so
// tapping High while it was on marked High as the chosen position and moved nothing - two controls on one card,
// the losing one still reporting itself as chosen. Choosing a position turns the top chip off through that
// chip's own click, so the control the person just touched is the one that takes effect.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(path.resolve(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);
  await p.locator('#lpSubFile').setInputFiles('' + path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(900);

  const state = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const top = document.getElementById('subTopBtn329');
    const chips = [...document.querySelectorAll('#lpSubPos356 button')].map((b) => ({ t: b.textContent.trim(), on: b.getAttribute('aria-pressed') === 'true' }));
    return { top: top ? top.getAttribute('aria-pressed') === 'true' : null, chips: chips, ovTop: ov ? ov.style.top : null, ovBottom: ov ? ov.style.bottom : null };
  });
  const tapPos = (name) => p.evaluate((n) => {
    const b = [...document.querySelectorAll('#lpSubPos356 button')].find((x) => x.textContent.trim() === n);
    b.click();
  }, name);

  // On top, then choose High: the top chip gives way and the line moves.
  await p.evaluate(() => document.getElementById('subTopBtn329').click());
  await p.waitForTimeout(250);
  const onTop = await state();
  assert.equal(onTop.top, true, 'Subtitles on top is on to begin with');
  assert.equal(onTop.ovTop, '7%', 'and the line is pinned at the top (' + onTop.ovTop + ')');

  await tapPos('High');
  await p.waitForTimeout(300);
  const high = await state();
  assert.equal(high.top, false, 'choosing High turns Subtitles on top off');
  assert.equal(high.chips.find((c) => c.t === 'High').on, true, 'High reads as chosen');
  assert.equal(high.ovTop, '', 'the top pin is gone (' + high.ovTop + ')');
  assert.equal(high.ovBottom, '24%', 'and the line sits where High puts it (' + high.ovBottom + ')');
  assert.equal(high.chips.filter((c) => c.on).length, 1, 'exactly one position chip reads as chosen');

  // And the plain default still works from there.
  await tapPos('Default position');
  await p.waitForTimeout(300);
  const def = await state();
  assert.equal(def.ovBottom, '', 'Default position puts the line back (' + def.ovBottom + ')');
  assert.equal(def.chips.find((c) => c.t === 'Default position').on, true, 'and reads as chosen');

  assert.deepEqual(errors, []);
  console.log('PASS choosing a subtitle position turns Subtitles on top off, and the two controls agree');
}).catch((e) => { console.error(e); process.exitCode = 1; });
