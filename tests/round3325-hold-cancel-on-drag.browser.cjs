// Round 3325: "hold to remove" must not fire when the finger is moving.
// The saved-look chips (hold a look to remove it) and the Often-used bar (hold a
// control to drop it) started their 600ms hold timer on pointerdown and cancelled it
// only on pointerup/leave/cancel. A finger that slides across the chip while the page
// scrolls, or an attempted swipe along the row, kept the timer running, so the look was
// deleted or the control dropped while the user was scrolling. A move of more than 10px
// now cancels the hold; a still finger still removes, and the chips no longer answer a
// long press with the iOS text-selection menu.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const looks = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1')).looks301 || []; } catch (e) { return []; } });
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1'));
    prefs.looks301 = [{ name: 'Evening', theme: 'dark', accent: 'teal' }, { name: 'Day', theme: 'light', accent: 'teal' }];
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details.sec-collapsed').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(300);
  const send = (type, x, y) => p.evaluate(([type, x, y]) => {
    const c = document.querySelector('#myLooksRow301 .chip');
    c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  }, [type, x, y]);
  // A finger that slides while it is down is scrolling, not holding.
  await send('pointerdown', 100, 100);
  await send('pointermove', 126, 104);
  await p.waitForTimeout(800);
  await send('pointerup', 126, 104);
  await p.waitForTimeout(150);
  assert.deepEqual((await looks()).map(l => l.name), ['Evening', 'Day'], 'a moving pointer does not remove the look');
  // A still finger is still a hold.
  await send('pointerdown', 100, 100);
  await p.waitForTimeout(800);
  await send('pointerup', 100, 100);
  await p.waitForTimeout(150);
  assert.deepEqual((await looks()).map(l => l.name), ['Day'], 'a still hold still removes the look');
  const sel = await p.evaluate(() => { const c = document.querySelector('#myLooksRow301 .chip'); const cs = getComputedStyle(c); return { us: cs.userSelect || cs.webkitUserSelect, callout: cs.webkitTouchCallout }; });
  assert.equal(sel.us, 'none', 'the chip does not let iOS select its text on a long press (' + JSON.stringify(sel) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a moving finger cancels the hold and a still one still removes');
});
