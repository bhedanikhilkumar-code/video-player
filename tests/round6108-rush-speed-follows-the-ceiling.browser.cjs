// Round 6108 fix (w2): the Speed ceiling caps the rush when it runs, but the Rush speed row
// ignored it - with the ceiling at 1.5x, tapping 3x answered "Rush speed set to 3x." while
// holding rushed at 1.5x. The speed chips beside it turn themselves off above the ceiling and
// say why, so this row does the same.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, speedCap294: 1.5 }));
  });
  await boot();
  const chip = (v) => p.evaluate((val) => {
    const c = document.querySelector('#rushSpeedChips .chip[data-value="' + val + '"]');
    return c ? { disabled: c.disabled, active: c.classList.contains('active') } : null;
  }, v);
  const one = await chip('1.5'), two = await chip('2'), three = await chip('3');
  assert.ok(one && two && three, 'the rush chips are there');
  assert.equal(one.disabled, false, 'the chip at the ceiling stays usable');
  assert.equal(two.disabled, true, '2x is off above a 1.5x ceiling');
  assert.equal(three.disabled, true, '3x is off above a 1.5x ceiling');
  assert.equal(one.active, true, 'the chip that matches the capped rush reads as chosen');
  // a tap on a chip above the ceiling changes nothing and says why
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').rushSpeed);
  await p.evaluate(() => { const c = document.querySelector('#rushSpeedChips .chip[data-value="3"]'); if (c) c.click(); });
  await p.waitForTimeout(250);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').rushSpeed);
  assert.equal(after, before, 'the refused chip does not save 3x');
  // raising the ceiling brings the faster chips back without a reload
  await p.evaluate(() => { document.getElementById('speedCapRow294').querySelector('.chip[data-cap="0"]').click(); });
  await p.waitForTimeout(250);
  const three2 = await chip('3');
  assert.equal(three2.disabled, false, 'with no ceiling 3x is usable again');
  console.log('PASS the rush speed chips follow the speed ceiling');
});
