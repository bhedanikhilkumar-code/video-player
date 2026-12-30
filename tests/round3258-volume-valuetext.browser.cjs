// The volume slider announced a bare number ("80") while its label said
// "Volume: 80%". It now carries aria-valuetext with the same text, painted in
// the shared label function and the two direct paint spots (init, fade-in).
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const vol = p.locator('#vol');
  await vol.evaluate(el => { el.value = '45'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const tx = await vol.getAttribute('aria-valuetext');
  if (tx !== '45%') throw new Error('volume slider aria-valuetext is ' + JSON.stringify(tx) + ' at 45 (expected "45%")');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS volume slider speaks its percent');
});
