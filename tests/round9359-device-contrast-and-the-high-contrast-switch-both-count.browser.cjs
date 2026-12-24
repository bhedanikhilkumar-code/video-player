// Round 9359: "The app also follows your device settings for reduced motion and contrast."
//
// Reduced motion was proved in round 9354. Contrast is the other half, and it does not work the same way: the device
// setting does not put the app's own high-contrast class on the page, it is answered by a media query in the CSS. So the
// check is the thing a person sees - a control's border is heavier with the device preference on than without it - and
// then that the app's own switch does more than that, by marking the page and thickening the same border.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const chipBorder = () => p.evaluate(() => {
    const c = document.querySelector('.chip');
    const cs = getComputedStyle(c);
    return { width: cs.borderTopWidth, style: cs.borderTopStyle, hc: document.documentElement.classList.contains('high-contrast') };
  });

  // Device contrast on, from the first paint.
  await p.emulateMedia({ contrast: 'more' });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const device = await chipBorder();
  assert.equal(device.style, 'solid', 'borders stay solid under device contrast (' + device.style + ')');
  assert.equal(device.width, '2px', 'and the device preference thickens them (' + device.width + ')');

  // Device contrast off: the same border is thinner, which is what makes the difference above a real effect.
  await p.emulateMedia({ contrast: 'no-preference' });
  await boot();
  await p.waitForTimeout(400);
  const plain = await chipBorder();
  assert.equal(plain.width, '1px', 'without it the border is 1px (' + plain.width + ')');

  // The app's own switch, which is the stronger of the two.
  await p.evaluate(() => { const c = document.getElementById('a11yHc'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(500);
  const own = await chipBorder();
  assert.equal(own.hc, true, 'the app marks the page high-contrast');
  assert.equal(own.width, '2px', 'and thickens the border the same way (' + own.width + ')');

  console.log('Round 9359: device contrast thickens a control border 1px -> 2px, and the app\'s own switch marks the page and does the same');
  process.exit(0);
});
