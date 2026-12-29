// Round 11244 (w16): the "Welcome back" card opens by itself on the first visit of the day, inside Help, and its
// dismiss button (✕, aria-label "Dismiss the greeting") hides the card while it holds the focus, so the person is
// dropped onto the page body - the same loss round 11237 fixed in the calendar card. The card's own resume chip is
// not always there (it hides when nothing is unfinished), so the place to land is the heading of the card that takes
// the greeting's place, which is always on screen in Help: "What's new".
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.removeItem('vp-greet296.v1');
    const q = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'].map((id, i) => ({ id, title: 'Video ' + String.fromCharCode(65 + i) }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: q, later: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  // The card lives inside Help, so the person opens Help first - that is the surface the card is on.
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('help'); });
  await p.waitForTimeout(300);

  const shown = await p.evaluate(() => {
    const btn = document.getElementById('greetCloseBtn296');
    const card = btn && btn.closest('[id]');
    return {
      hasBtn: !!btn,
      label: btn ? btn.getAttribute('aria-label') : null,
      cardId: card ? card.id : null,
      onScreen: !!(btn && btn.getClientRects().length),
    };
  });
  assert.equal(shown.hasBtn, true, 'the greeting card carries a dismiss button: ' + JSON.stringify(shown));
  assert.equal(shown.onScreen, true, 'the card is on screen once Help is open, on the first visit of the day: ' + JSON.stringify(shown));

  await p.evaluate(() => document.getElementById('greetCloseBtn296').focus());
  const held = await p.evaluate(() => document.activeElement.id);
  assert.equal(held, 'greetCloseBtn296', 'the dismiss button can hold the focus');

  await p.evaluate(() => document.getElementById('greetCloseBtn296').click());
  await p.waitForTimeout(120);

  const after = await p.evaluate(() => {
    const a = document.activeElement;
    return {
      id: a ? a.id : null,
      tag: a ? a.tagName : null,
      onScreen: !!(a && a.getClientRects().length),
      cardHidden: !!(document.getElementById('greetCloseBtn296') && !document.getElementById('greetCloseBtn296').getClientRects().length),
    };
  });
  assert.equal(after.cardHidden, true, 'the card is gone: ' + JSON.stringify(after));
  assert.notEqual(after.tag, 'BODY', 'dismissing the card does not drop the focus onto the page body: ' + JSON.stringify(after));
  assert.equal(after.onScreen, true, 'the focus lands on something on screen: ' + JSON.stringify(after));
  assert.equal(after.id, 'whatsNewH', 'the focus lands on the heading of the card that takes the greeting card\'s place: ' + JSON.stringify(after));
  console.log('PASS dismissing the greeting keeps the focus on the page: ' + JSON.stringify(after));
});
