// Round 8399 (worker 4): where a card already keeps a line naming the missing piece, the disabled control has to
// reference it. The pointer-rest card says "Load a video first, then pointer rest works." in its status line, and
// nothing pointed at it, so the sentence existed for everyone except the person on the control.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  // the real card: with no video loaded the pointer-rest control is disabled and must point at the card's line
  const real = await p.evaluate(() => {
    const c = document.getElementById('dwellEnable432');
    const line = document.getElementById('dwellStatus432');
    if (!c || !line) return { missing: true };
    const ref = c.getAttribute('aria-describedby');
    return { disabled: c.disabled, ref, said: ref ? (document.getElementById(ref) || {}).textContent : '', lineText: (line.textContent || '').trim() };
  });
  console.log('  pointer rest: disabled=' + real.disabled + ' describedby=' + real.ref + ' says "' + String(real.said).slice(0, 60) + '"');
  assert.ok(!real.missing, 'the pointer-rest control and its status line are on the page');
  assert.equal(real.disabled, true, 'with no video loaded the pointer-rest control is disabled');
  assert.equal(real.ref, 'dwellStatus432', 'the disabled control must reference the line that names what is missing');
  assert.ok(/Load a video first/.test(String(real.said)), 'what the control references must name the missing piece');

  // a control that is not disabled must carry no reference, and one that comes back to life must lose it
  const toggled = await p.evaluate(async () => {
    const c = document.getElementById('dwellEnable432');
    const hadRef = c.getAttribute('aria-describedby');
    c.disabled = false;
    await new Promise((r) => setTimeout(r, 60));
    const afterEnable = c.getAttribute('aria-describedby');
    c.disabled = true;
    await new Promise((r) => setTimeout(r, 60));
    const afterDisable = c.getAttribute('aria-describedby');
    return { hadRef, afterEnable, afterDisable };
  });
  console.log('  enable -> ' + JSON.stringify(toggled.afterEnable) + ', disable again -> ' + JSON.stringify(toggled.afterDisable));
  assert.equal(toggled.afterEnable, null, 'an enabled control must not keep the disabled reason');
  assert.equal(toggled.afterDisable, 'dwellStatus432', 'a control disabled again must pick the reference back up');

  console.log('PASS: a card line that already names the missing piece is referenced by the control it explains, and ' +
    'the reference follows the control between disabled and enabled');
});
