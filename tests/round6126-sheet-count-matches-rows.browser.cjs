/* Round 6126 (w2): the sheet's filter says "Showing 4 of 59 shortcuts." and that sentence is a claim
   about what the reader can see. The count is computed from the filter's own predicate, not from the
   rendered rows, so the two drift apart the moment a row is hidden for some other reason. Measured
   before writing this: they agree today in every case tried - a word that matches many, one that
   matches nothing, one that matches exactly one row, an empty box, and with a key of the reader's own
   bound (the "Your own keys" line counts once and hides when it does not match). This is a guard, not
   a fix: it fails if the count and the visible rows ever disagree, in either direction.
   Round 9093: two repairs. Round 9199 gave a single match its own sentence ("Showing one of 64
   shortcuts."), which this pin read as the number 64, so the one-row cases were red on main before
   this round touched anything; the count is parsed by its wording now. And a word that matches
   nothing no longer prints a count - zero is named by the empty note, not by "Showing 0 of 64" - so
   that case asks for the hidden count and the visible note instead of comparing a zero to the rows. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();

  const openSheet = async () => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press('?');
    await p.waitForFunction(() => !!document.getElementById('scSheetFind'));
  };
  const measure = (q) => p.evaluate((q) => {
    const input = document.getElementById('scSheetFind');
    input.value = q; input.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('#scHelpOverlay .sc-help-list li')];
    const visible = rows.filter((li) => li.getClientRects().length > 0);
    const count = document.getElementById('scSheetFindCount');
    const none = document.getElementById('scSheetFindNone');
    const text = count.textContent || '';
    const one = /^Showing one of/.test(text);
    const nums = text.match(/\d+/g) || [];
    return {
      text, shown: one ? 1 : (nums.length ? Number(nums[0]) : null), total: nums.length ? Number(nums[nums.length - 1]) : null,
      countHidden: count.hidden, visible: visible.length, rows: rows.length,
      emptyShown: !none.hidden,
      mismatchedText: q ? visible.filter((li) => !(li.textContent || '').toLowerCase().includes(q.toLowerCase())).length : 0,
    };
  }, q);

  const check = (q, r) => {
    if (!q) { assert.equal(r.countHidden, true, 'an empty box shows no count'); assert.equal(r.visible, r.rows, 'an empty box hides nothing'); return; }
    if (r.visible === 0) {
      assert.equal(r.countHidden, true, 'nothing matched, so no zero count is printed for ' + JSON.stringify(q) + ': ' + r.text);
      assert.equal(r.emptyShown, true, 'the empty note names the state for ' + JSON.stringify(q));
      return;
    }
    assert.equal(r.countHidden, false, 'a filter shows the count: ' + q);
    assert.equal(r.shown, r.visible, 'the count matches the visible rows for ' + JSON.stringify(q) + ': ' + r.text);
    assert.equal(r.total, r.rows, 'the total is every row, hidden or not, for ' + JSON.stringify(q));
    assert.equal(r.mismatchedText, 0, 'every visible row contains the word for ' + JSON.stringify(q));
    assert.equal(r.emptyShown, r.visible === 0, 'the empty note shows exactly when nothing matches: ' + q);
  };

  await openSheet();
  for (const q of ['', 'loop', 'zzzz', 'a', 'Space']) check(q, await measure(q));
  const before = (await measure('')).rows;

  // bind one key of the reader's own, so the "Your own keys" line is in the list too
  await p.evaluate(() => { document.getElementById('scHelpClose').click(); });
  await p.waitForFunction(() => !document.getElementById('scHelpOverlay'));
  await p.evaluate(() => {
    const sel = document.getElementById('xkAct280'); sel.value = sel.options[0].value;
    document.getElementById('xkSet280').click();
  });
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('!');
  await p.waitForFunction(() => { const m = document.getElementById('xkList280'); return m && m.children.length > 0; });

  await openSheet();
  const withOwn = (await measure('')).rows;
  assert.equal(withOwn, before + 1, 'the reader\'s own keys count as one line');
  for (const q of ['Space', 'Mute', 'zzzz', '!']) check(q, await measure(q));
  console.log('Round 6126 sheet count: the count matches the visible rows in every case, ' + withOwn + ' rows with one key of the reader\'s own');
});
