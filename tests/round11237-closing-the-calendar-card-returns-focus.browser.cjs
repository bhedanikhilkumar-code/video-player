// Round 11237 (w16): the "Add to calendar" card closes onto the page body. The toggle sets aria-expanded to false,
// and the Close chip inside the card hides the panel while it holds the focus - so a keyboard user who closes the
// card is dropped at the top of the document, and the next Tab starts over. The app already keeps this promise
// elsewhere (round 3516's frame viewer, and the setup card's "Not now", which focuses its button back), and the
// button that opened the card is the place to come back to: it is always on screen and it carries the state.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  const where = () => p.evaluate(() => {
    const a = document.activeElement;
    const btn = document.getElementById('calBtn');
    return {
      id: a ? a.id : null,
      tag: a ? a.tagName : null,
      onScreen: !!(a && a.getClientRects().length),
      btnOnScreen: !!(btn && btn.getClientRects().length),
      expanded: btn ? btn.getAttribute('aria-expanded') : null,
    };
  });

  const open = await p.evaluate(() => {
    if (window.vpExpandSection) window.vpExpandSection('library');
    const btn = document.getElementById('calBtn');
    if (!btn) return 'no calBtn';
    btn.click();
    return btn.getAttribute('aria-expanded');
  });
  assert.equal(open, 'true', 'the calendar card opens and says so: ' + open);

  const inside = await p.evaluate(() => {
    const close = document.getElementById('calClose');
    if (!close) return 'no calClose';
    close.focus();
    return document.activeElement === close;
  });
  assert.equal(inside, true, 'the Close chip inside the card can hold the focus');

  await p.evaluate(() => document.getElementById('calClose').click());
  await p.waitForTimeout(120);

  const after = await where();
  assert.equal(after.expanded, 'false', 'the card is closed: ' + JSON.stringify(after));
  assert.equal(after.btnOnScreen, true, 'the button that opened it is still on screen: ' + JSON.stringify(after));
  assert.equal(after.id, 'calBtn', 'closing the card gives the focus back to the button that opened it: ' + JSON.stringify(after));
  assert.equal(after.onScreen, true, 'and the focus is on something a person can see: ' + JSON.stringify(after));
  console.log('PASS closing the calendar card returns the focus to its button');
});
