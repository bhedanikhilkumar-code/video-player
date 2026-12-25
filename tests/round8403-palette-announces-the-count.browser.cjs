// Typing in the palette changed the result list silently for anyone using a screen reader: the rows
// appeared and vanished with no word that the query had done anything, and "No matches." was written on
// screen only. The count is spoken now, and cleared when the box is emptied so no stale count is left.
// The keyboard path with an empty list is pinned in the same test: no rows, six keys, no throw and no
// selection invented.
// Round 8403.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-tour.v1', '1');
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => ({
    live: (document.getElementById('vpPalLive') || {}).textContent || '',
    rows: document.querySelectorAll('#vpPalList .vp-pal-item').length,
    empty: (document.querySelector('#vpPalList .vp-pal-empty') || {}).textContent || '',
    active: (document.getElementById('vpPalIn') || {}).getAttribute ? document.getElementById('vpPalIn').getAttribute('aria-activedescendant') : null,
    open: !!(document.getElementById('vpPal') && document.getElementById('vpPal').open),
  }));

  // A query with matches speaks the count it drew.
  await p.fill('#vpPalIn', 'sleep');
  await p.waitForTimeout(400);
  let st = await state();
  assert.ok(st.rows > 1, 'the query drew rows (' + st.rows + ')');
  assert.equal(st.live, st.rows + ' results', 'and the live region says how many (' + JSON.stringify(st.live) + ')');

  // A query with one match speaks the singular.
  await p.fill('#vpPalIn', 'Per-video volume');
  await p.waitForTimeout(400);
  st = await state();
  assert.equal(st.rows, 1, 'one row for a name that is listed once (' + st.rows + ')');
  assert.equal(st.live, '1 result', 'and the singular is spoken (' + JSON.stringify(st.live) + ')');

  // A query with no matches says so out loud, and the six keys with nothing selected do not throw.
  await p.fill('#vpPalIn', 'zzzzz');
  await p.waitForTimeout(400);
  st = await state();
  assert.equal(st.rows, 0, 'no rows (' + st.rows + ')');
  assert.equal(st.empty, 'No matches.', 'the empty row is on screen (' + JSON.stringify(st.empty) + ')');
  assert.equal(st.live, 'No matches.', 'and spoken (' + JSON.stringify(st.live) + ')');
  assert.equal(st.active, null, 'nothing is selected (' + JSON.stringify(st.active) + ')');
  for (const k of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Shift+Enter', 'Enter']) {
    await p.keyboard.press(k);
    await p.waitForTimeout(200);
    st = await state();
    assert.ok(st.open, 'the palette stays open after ' + k);
    assert.equal(st.active, null, 'and ' + k + ' selects nothing in an empty list (' + JSON.stringify(st.active) + ')');
  }
  assert.deepEqual(errors, [], 'and no key in an empty list throws');

  // Emptying the box clears the announcement rather than leaving a stale count.
  await p.fill('#vpPalIn', '');
  await p.waitForTimeout(400);
  st = await state();
  assert.equal(st.live, '', 'an empty box leaves nothing announced (' + JSON.stringify(st.live) + ')');
  assert.ok(st.rows > 100, 'while the full list is back (' + st.rows + ')');

  console.log('PASS the palette speaks its result count, and an empty list takes every key quietly');
});
