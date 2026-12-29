/* Round 6131 (w2): the local practice loop's two drag handles and its six trim chips say nothing on
   screen - their words live in aria-label only. Those labels were written once when the panel was
   built, which is before any language is chosen, so switching to Hindi or Gujarati left a screen
   reader announcing "Loop start handle" and "Trim step: one second" over a panel that was otherwise
   translated. Measured before the fix: all eight labels English in Hindi. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const out = {};
    for (const id of ['lpLoopAHandle7587', 'lpLoopBHandle7587', 'lpTrimStepFine7569', 'lpTrimStepCoarse7569']) {
      const el = document.getElementById(id);
      out[id] = el ? el.getAttribute('aria-label') : '(missing)';
    }
    out.trimChips = [...document.querySelectorAll('#lpLoopBox .chip[data-trim]')].map((c) => c.getAttribute('aria-label'));
    return out;
  });
  const before = await read();
  assert.equal(before.lpLoopAHandle7587, 'Loop start handle', 'the handle starts in English: ' + before.lpLoopAHandle7587);
  assert.equal(before.trimChips.length, 4, 'four trim chips: ' + before.trimChips.length);

  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForTimeout(700);
  const after = await read();
  const DEV = /[\u0900-\u097F]/;
  const bad = Object.entries(after).filter(([k, v]) => k !== 'trimChips' && !DEV.test(String(v))).map(([k, v]) => k + ' = ' + JSON.stringify(v));
  after.trimChips.forEach((v, i) => { if (!DEV.test(String(v))) bad.push('trimChip[' + i + '] = ' + JSON.stringify(v)); });
  if (bad.length) {
    console.error('FAIL: ' + bad.length + ' loop labels stayed English after switching to Hindi:');
    bad.forEach((b) => console.error(' - ' + b));
    throw new Error('the practice loop labels do not follow the language');
  }
  console.log('Round 6131 loop labels: 8 of 8 follow the language (' + JSON.stringify(after.lpLoopAHandle7587) + ', ' + JSON.stringify(after.trimChips[0]) + ')');
});
