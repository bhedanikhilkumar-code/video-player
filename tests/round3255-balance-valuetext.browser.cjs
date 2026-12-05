// The balance slider spoke its raw number (-40) to screen readers while the
// visible label said "Left 40%". It now carries aria-valuetext with the same
// friendly words, repainted through the shared renderer (input, keys, relang).
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const bal = p.locator('#lpBal');
  await bal.evaluate(el => { el.value = '-40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const left = await bal.getAttribute('aria-valuetext');
  if (left !== 'Left 40%') throw new Error('balance slider aria-valuetext is ' + JSON.stringify(left) + ' at -40 (expected "Left 40%")');
  await bal.evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const center = await bal.getAttribute('aria-valuetext');
  if (center !== 'Center') throw new Error('balance slider aria-valuetext is ' + JSON.stringify(center) + ' at 0 (expected "Center")');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS balance slider speaks Left/Right/Center words');
});
