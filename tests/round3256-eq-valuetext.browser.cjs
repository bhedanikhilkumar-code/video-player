// The equalizer and boost sliders spoke bare numbers ("7", "250") while their
// labels said "+7 dB" and "250%". They now carry aria-valuetext with the same
// text as the visible label, painted through eqLabel and setGain.
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const bass = p.locator('#lpEqB'), gain = p.locator('#lpGain');
  await bass.evaluate(el => { el.value = '7'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const bTx = await bass.getAttribute('aria-valuetext');
  if (bTx !== '+7 dB') throw new Error('bass slider aria-valuetext is ' + JSON.stringify(bTx) + ' at 7 (expected "+7 dB")');
  await bass.evaluate(el => { el.value = '-3'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const bTx2 = await bass.getAttribute('aria-valuetext');
  if (bTx2 !== '-3 dB') throw new Error('bass slider aria-valuetext is ' + JSON.stringify(bTx2) + ' at -3 (expected "-3 dB")');
  await gain.evaluate(el => { el.value = '250'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const gTx = await gain.getAttribute('aria-valuetext');
  if (gTx !== '250%') throw new Error('boost slider aria-valuetext is ' + JSON.stringify(gTx) + ' at 250 (expected "250%")');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS equalizer and boost sliders speak dB and percent words');
});
