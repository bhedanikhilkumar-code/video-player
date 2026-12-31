// Round 16545 (lane w17): the picture reset says what it did.
// "Reset picture tuning" puts brightness, contrast and colour strength back to 100% in one press. Measured on the base with a
// local video loaded and brightness raised to 102% with the arrow keys: the press put the three sliders back at 100 and
// --vp-adjust back to brightness(1) contrast(1) saturate(1), and nothing was said - no note, no live region - so a reader who
// cannot see the sliders move had no way to know it landed.
//
// The pin carries the fix's own promise and the neighbours it must not break: the press still puts all three back to 100%
// (the values, the outputs and the picture), focus stays on the chip that was pressed, and the app now says its line.
// GUARD-BUDGET: 150 s - measured 26 s on this box: one boot pair from the harness, one local clip loaded (the card
// only appears with a video), five arrow presses on the brightness slider, one press of the reset.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  const clip = '/tmp/w17-clip.webm';
  if (!fs.existsSync(clip)) {
    const src = require('./fixtures/clip-webm.b64.js');
    const b64 = typeof src === 'string' ? src : (src.b64 || src.data || '');
    fs.writeFileSync(clip, Buffer.from(String(b64), 'base64'));
  }
  const state = () => p.evaluate(() => {
    const g = (id) => document.getElementById(id);
    return {
      vals: ['picBright266', 'picContrast266', 'picSat266'].map((i) => g(i).value),
      outs: ['picBright266', 'picContrast266', 'picSat266'].map((i) => g(i).previousSibling.textContent),
      adjust: getComputedStyle(document.documentElement).getPropertyValue('--vp-adjust').trim(),
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'none'
    };
  });

  // the picture card only appears once a video is open
  await openSource();
  await p.evaluate(() => { const c = document.getElementById('picture266'); if (c) c.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => { const c = document.getElementById('picture266'); return !!(c && c.offsetParent); }), true,
    'premise: the picture tuning card is on the page with a video open');
  if (!await p.evaluate(() => document.getElementById('picture266').open)) await p.click('#picture266 > summary');
  await p.waitForTimeout(300);

  // premise: everything starts at 100%
  const before = await state();
  assert.deepEqual(before.vals, ['100', '100', '100'], 'premise: the three sliders start at 100, they are ' + JSON.stringify(before.vals));
  assert.equal(before.adjust, 'brightness(1) contrast(1) saturate(1)', 'premise: the picture starts untouched, it is ' + before.adjust);

  // the person raises brightness with the arrow keys, the way a keyboard user does
  await p.focus('#picBright266');
  for (let i = 0; i < 5; i += 1) await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(400);
  const raised = await state();
  assert.equal(raised.vals[0], '105', 'premise: five arrow presses took brightness to 105, it is ' + raised.vals[0]);
  assert.equal(raised.adjust, 'brightness(1.05) contrast(1) saturate(1)', 'premise: the picture took it, it is ' + raised.adjust);

  // the press: all three back to 100, the picture back to 1, and the app says its line
  await p.click('#picReset266');
  await p.waitForTimeout(800);
  const after = await state();
  assert.deepEqual(after.vals, ['100', '100', '100'], 'the reset put all three back to 100, they are ' + JSON.stringify(after.vals));
  assert.deepEqual(after.outs, ['100%', '100%', '100%'], 'the three outputs read 100% again, they read ' + JSON.stringify(after.outs));
  assert.equal(after.adjust, 'brightness(1) contrast(1) saturate(1)', 'the picture went back with them, it is ' + after.adjust);
  assert.equal(/Picture tuning reset/.test(after.toast), true,
    'the reset said what it did, the note read "' + after.toast + '"');
  assert.equal(/100%/.test(after.toast), true, 'the note names what it went back to, it read "' + after.toast + '"');
  assert.equal(after.focus, 'picReset266', 'the press left focus on the chip it was pressed with, it is on ' + after.focus);
});
