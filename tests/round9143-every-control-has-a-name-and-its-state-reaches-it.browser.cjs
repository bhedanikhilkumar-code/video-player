// Round 9143: a card line can be a perfect live region and a reader can still hear the card's title and stop, if the
// state is not in the accessible name. So this asks the accessibility tree, not the markup: every visible control has
// a name at all, and a control whose state changes has a snapshot that changes with it - compared before and after on
// the same element, because a name that is right afterwards but was already right beforehand proves nothing.
//
// Measured on main: 911 visible controls, 0 with no name (counting text, aria-label, aria-labelledby, title,
// label[for], a wrapping label, alt and placeholder as the ways a control can be named). The theme control reads
// "Theme: Auto. Activate to change theme." and then "Theme: Day/Night. Activate to change theme."; a pressed toggle
// gains [pressed] and its name moves off -> on; a checkbox gains [checked].
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const audit = await p.evaluate(() => {
    const vis = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.sec-collapsed');
    const namedBy = el => {
      if ((el.textContent || '').trim()) return 'text';
      if (el.getAttribute('aria-label')) return 'aria-label';
      if (el.getAttribute('aria-labelledby')) return 'aria-labelledby';
      if (el.getAttribute('title')) return 'title';
      if (el.id && document.querySelector('label[for="' + el.id + '"]')) return 'label[for]';
      if (el.closest('label')) return 'wrapping label';
      if (el.getAttribute('alt')) return 'alt';
      if (el.getAttribute('placeholder')) return 'placeholder';
      return null;
    };
    const controls = [...document.querySelectorAll('button,[role="button"],a[href],input,select,textarea')].filter(vis);
    return { total: controls.length, unnamed: controls.filter(c => !namedBy(c)).map(c => ({ tag: c.tagName.toLowerCase(), id: c.id || null, cls: String(c.className).slice(0, 28) })) };
  });
  assert.ok(audit.total >= 300, 'the page really painted its controls, so an empty audit cannot pass by finding nothing: ' + audit.total);
  assert.deepEqual(audit.unnamed, [], 'every visible control has a name a reader can say: ' + JSON.stringify(audit.unnamed.slice(0, 8)));

  // A name that changes with the state, compared on the same element before and after. The theme control was the
  // other candidate and is deliberately not asserted: Playwright's snapshot gives it a name that mixes its text and
  // its aria-label, so a regression that dropped the state from the name still read as a change. An assertion that
  // cannot fail is worse than no assertion, so this one is the pressed toggle, where the state is its own token.
  const snap = sel => p.locator(sel).first().ariaSnapshot();
  const nameOf = s => { const m = String(s).match(/button\s+"([^"]*)"/); return m ? m[1] : null; };
  const toggleBefore = await snap('#simpleModeBtn');
  await p.evaluate(() => document.getElementById('simpleModeBtn').click());
  await p.waitForTimeout(350);
  const toggleAfter = await snap('#simpleModeBtn');
  assert.notEqual(toggleAfter, toggleBefore, 'a pressed toggle reaches the tree as pressed, not only as colour: ' + JSON.stringify({ before: toggleBefore, after: toggleAfter }));
  assert.match(toggleAfter, /pressed/, 'and it is the pressed state a reader hears: ' + toggleAfter);
  assert.notEqual(nameOf(toggleAfter), nameOf(toggleBefore), 'the toggle says which state it is in, off before and on after: ' + JSON.stringify({ before: nameOf(toggleBefore), after: nameOf(toggleAfter) }));

  console.log('PASS ' + audit.total + ' visible controls, none unnamed, and the pressed state reaches the tree: ' + JSON.stringify({ toggle: toggleAfter.trim() }));
}).catch(error => { console.error(error); process.exitCode = 1; });
