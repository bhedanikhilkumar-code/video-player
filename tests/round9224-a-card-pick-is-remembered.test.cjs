// Round 9224: a card heading picked from the finder is remembered.
//
// The finder keeps the last five picks under "Recently used", stored as stable keys so a language switch cannot
// orphan them. The card rows added in 9215 store "head:<id>", which that key test did not know: the pick fell
// through to the branch that treats a stored value as an old translated label, matched no row, and was dropped -
// and the store was rewritten without it. So every card pick was remembered for exactly as long as the palette
// stayed open, then quietly thrown away.
//
// The test picks a card heading, closes the finder, opens it again, and requires the pick to be under Recently
// used and still in the store.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const open = async () => {
    await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
    await p.waitForFunction(() => !!document.getElementById('vpPalIn'), null, { timeout: 5000 });
    await p.waitForTimeout(300);
  };
  const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); };

  await open();
  const picked = await p.evaluate(() => {
    const b = document.getElementById('vpPalIn');
    b.focus(); b.value = 'Chapters'; b.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
    const r = rows.find((x) => x.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim() === 'Chapters');
    if (!r) return false;
    r.click(); return true;
  });
  assert.ok(picked, 'the chapters card row is in the finder');
  await p.waitForTimeout(400);
  const stored = await p.evaluate(() => localStorage.getItem('vp-pal-recent.v1'));
  assert.ok(/head:/.test(stored || ''), 'the pick is stored under its stable key (' + JSON.stringify(stored) + ')');

  await close();
  await open();
  const seen = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden);
    return rows.slice(0, 3).map((x) => x.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim());
  });
  const after = await p.evaluate(() => localStorage.getItem('vp-pal-recent.v1'));
  assert.equal(seen[0], 'Chapters', 'the card pick is the first row of Recently used when the finder reopens (' + JSON.stringify(seen) + ')');
  assert.ok(/head:/.test(after || ''), 'and it is still in the store (' + JSON.stringify(after) + ')');
  console.log('PASS a card heading pick survives closing the finder: ' + JSON.stringify(seen[0]) + ' and ' + after);
});
