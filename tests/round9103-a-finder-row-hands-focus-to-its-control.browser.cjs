// Round 9103: the palette's subtitle says "Takes you to the control", and the page did scroll there, but focus went
// back to the Search button in the header - so a keyboard user who picked a row was looking at the control while
// their next Tab walked from the header. A row that goes somewhere hands focus to the control it names now, adding
// tabindex -1 when the target cannot take focus itself. Rows that do something (Collapse all) and the six demo rows
// (Toast spring and the rest) still return focus to whatever opened the palette.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);

  const open = async () => {
    await p.evaluate(() => { const b = document.getElementById('palBtn'); if (b) { b.focus(); b.click(); } });
    await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 8000 });
  };
  const ask = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(320);
    return p.evaluate(() => [...document.querySelectorAll('.vp-pal-item')].map((d) => ({ key: d.getAttribute('data-key') || '', label: (d.getAttribute('aria-label') || d.textContent || '').trim() })));
  };
  // Walk the highlight to the row we mean, then take it: the highlight starts above the first row.
  const highlight = async (key) => {
    for (let i = 0; i < 60; i++) {
      await p.keyboard.press('ArrowDown');
      const cur = await p.evaluate(() => {
        const id = document.getElementById('vpPalIn').getAttribute('aria-activedescendant');
        const row = id ? document.getElementById(id) : null;
        return row ? row.getAttribute('data-key') : '';
      });
      if (cur === key) return true;
    }
    return false;
  };
  const pickFirst = async () => {
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    return p.evaluate(() => ({
      active: (document.activeElement && (document.activeElement.id || document.activeElement.tagName)) || '',
      tab: document.activeElement ? document.activeElement.getAttribute('tabindex') : null,
      open: !!document.querySelector('#vpPalette') && document.querySelector('#vpPalette').offsetParent !== null,
    }));
  };

  // A control that is on screen at boot: the Favourites card's sort chip.
  await open();
  const sortRows = await ask('sort by rating');
  assert.ok(sortRows.some((r) => r.key === 'feat:#favSortRateBtn323'), 'the row for the favourites sort chip is there (' + JSON.stringify(sortRows.map((r) => r.key)) + ')');
  assert.equal(await highlight('feat:#favSortRateBtn323'), true, 'the highlight can reach that row');
  const atControl = await pickFirst();
  assert.equal(atControl.open, false, 'the palette closes on the pick');
  assert.equal(atControl.active, 'favSortRateBtn323', 'focus lands on the control the row named, not back in the header (' + atControl.active + ')');

  // A container target takes focus through tabindex -1 rather than being skipped. The card-title row for the
  // restore-points card is the first answer to the card's own name, and the card is a div, not a control.
  await open();
  const cardRows = await ask('restore points');
  const cardRow = cardRows[0];
  assert.ok(cardRow && cardRow.key === 'feat:#restoreCard', 'the first answer is the card itself, a div rather than a control (' + JSON.stringify(cardRow) + ')');
  assert.equal(await highlight(cardRow.key), true, 'the highlight reaches the card-title row');
  const atCard = await pickFirst();
  assert.equal(atCard.active, 'restoreCard', 'a card takes focus (' + atCard.active + ' for ' + cardRow.key + ')');
  assert.equal(atCard.tab, '-1', 'and it was made focusable for the purpose');

  // A row that does something returns focus to the opener.
  await open();
  await ask('collapse all');
  assert.equal(await highlight('act:secAllBtn'), true, 'the highlight reaches the Collapse all row');
  const afterAct = await pickFirst();
  assert.equal(afterAct.active, 'palBtn', 'a row that acts returns focus to the Search button (' + afterAct.active + ')');

  // A demo row does something too, even though it is built like a jump.
  await open();
  await ask('toast spring');
  assert.equal(await highlight('feat:#vpToast'), true, 'the highlight reaches the Toast spring row');
  const afterDemo = await pickFirst();
  assert.equal(afterDemo.active, 'palBtn', 'a demo row returns focus to the Search button (' + afterDemo.active + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a finder row that goes somewhere leaves focus on the control it named, and a row that acts leaves it where it was');
}).catch((e) => { console.error(e); process.exitCode = 1; });
