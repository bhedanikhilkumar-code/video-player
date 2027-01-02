// Round 17511 (w13): the glass sliders' fills were repainted by a 900 ms interval whether or not anything had changed.
// Measured on an idle page, three seconds produced 28 writes and all 28 wrote the value already in place; each write
// restyles the track that reads --sl-fill, and the interval never stops while the tab is visible. The fill is written
// only when it would change now. This guard holds three things:
//   1. an idle page writes no slider fill at all;
//   2. the interval still catches a slider another feature moved without an input event, which is why it exists;
//   3. a person moving a slider still sees the fill follow at once.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(4000);   // boot paints finish first: the interval is not the only writer at boot
  await p.evaluate(() => {
    window.__slFills = [];
    const P = CSSStyleDeclaration.prototype, real = P.setProperty;
    P.setProperty = function (name, value, prio) {
      if (name === '--sl-fill') window.__slFills.push(String(value));
      return real.call(this, name, value, prio);
    };
  });
  await p.waitForTimeout(3000);
  const idle = await p.evaluate(() => window.__slFills.length);
  assert.equal(idle, 0, 'an idle page does not rewrite the slider fills (' + idle + ' writes in three seconds)');

  // 2. the interval still catches a value another feature moved without an event
  const followed = await p.evaluate(async () => {
    const el = document.getElementById('vol');
    const before = el.style.getPropertyValue('--sl-fill');
    el.value = String(Number(el.min) + (Number(el.max) - Number(el.min)) / 2);
    await new Promise((r) => setTimeout(r, 1600));
    return { before: before, after: el.style.getPropertyValue('--sl-fill') };
  });
  assert.notEqual(followed.after, followed.before, 'the interval still repaints a slider another feature moved (' + JSON.stringify(followed) + ')');

  // 3. a person moving a slider sees the fill follow at once
  const moved = await p.evaluate(() => {
    const el = document.getElementById('dimRange');
    const before = el.style.getPropertyValue('--sl-fill');
    el.value = String(Number(el.min) + (Number(el.max) - Number(el.min)) / 4);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return { before: before, after: el.style.getPropertyValue('--sl-fill') };
  });
  assert.notEqual(moved.after, moved.before, 'moving a slider repaints its fill at once (' + JSON.stringify(moved) + ')');
  assert.match(moved.after, /%/, 'and the fill it paints is a percentage gradient (' + moved.after + ')');

  console.log('PASS an idle page writes no slider fill (' + idle + ' writes in three seconds), the interval still catches a moved slider, and an input repaints at once');
});
