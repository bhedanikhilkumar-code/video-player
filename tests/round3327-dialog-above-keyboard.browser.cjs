// Round 3327: the in-app dialog stays above the on-screen keyboard.
// vpAsk/vpConfirm is a fixed, vertically centred card. On iOS the layout viewport does not
// shrink when the keyboard opens, so the card stayed centred in the full screen height and
// its input and Save/Cancel row sat behind the keyboard - naming a playlist or a saved look
// meant typing blind and then hunting for the button. The page now tracks the visual
// viewport and lifts the card by the keyboard's height.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const openDialog = () => p.evaluate(() => { window.vpAsk('Name this look', '', {}); });
  const cardBox = () => p.evaluate(() => { const c = document.querySelector('#vpAskBg .vp-ask-card'); if (!c) return null; const r = c.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
  const keyboard = open => p.evaluate(open => {
    const vv = window.visualViewport;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => (open ? 420 : window.innerHeight) });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
    vv.dispatchEvent(new Event('resize'));
  }, open);
  await openDialog();
  await p.waitForTimeout(200);
  const before = await cardBox();
  assert.ok(before, 'the dialog opens');
  assert.ok(before.bottom > 430, 'without a keyboard the card is centred on the screen (' + JSON.stringify(before) + ')');
  await keyboard(true);
  await p.waitForTimeout(200);
  const after = await cardBox();
  assert.ok(after.bottom <= 430, 'with a 420px-tall visual viewport the whole card sits above the keyboard (' + JSON.stringify(after) + ', was ' + JSON.stringify(before) + ')');
  assert.ok(after.top >= 0, 'the card is not pushed off the top (' + JSON.stringify(after) + ')');
  await keyboard(false);
  await p.waitForTimeout(200);
  const back = await cardBox();
  assert.ok(Math.abs(back.bottom - before.bottom) <= 3, 'closing the keyboard puts the card back where it was (' + JSON.stringify(back) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the in-app dialog lifts above the on-screen keyboard and returns');
});
