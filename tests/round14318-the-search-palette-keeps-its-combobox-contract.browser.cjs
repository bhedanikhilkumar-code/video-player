// A regression pin for the Search palette's combobox contract, measured clean on the page at 390x844 and now held still:
// the modal dialog is named by its title, opening moves focus to the search field, the listbox rows are options with exactly
// one aria-selected, the field's aria-activedescendant names the row the arrow keys are on, and Escape gives focus back to
// the button that opened the palette. Nothing here is a new behaviour - the point is that a later change to the palette's
// render loop or its relabel pass cannot quietly drop one of these without a test going red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const state = () => p.evaluate(() => {
    const d = document.getElementById('vpPal');
    const input = document.getElementById('vpPalIn');
    const list = document.getElementById('vpPalList');
    const a = document.activeElement;
    const title = (document.getElementById('vpPalTitle') || {}).textContent || '';
    const name = d ? ((d.getAttribute('aria-label') || '').trim() || (d.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
      .map((id) => { const e = document.getElementById(id); return e ? (e.textContent || '').trim() : ''; }).join(' ').trim()) : '';
    const rows = list ? [...list.querySelectorAll('.vp-pal-item')] : [];
    const selected = rows.filter((r) => r.getAttribute('aria-selected') === 'true');
    return {
      open: !!(d && d.open), tag: d ? d.tagName : null, modal: d ? d.getAttribute('aria-modal') : null,
      name: name, title: title.trim(),
      focus: a ? (a.id || a.tagName.toLowerCase()) : 'none', inDialog: !!(d && a && d.contains(a)),
      listRole: list ? list.getAttribute('role') : null,
      rowCount: rows.length,
      options: rows.filter((r) => r.getAttribute('role') === 'option').length,
      selectedCount: selected.length,
      selectedId: selected.length ? selected[0].id : null,
      activeDescendant: input ? input.getAttribute('aria-activedescendant') : null,
      inputRole: input ? input.getAttribute('role') : null,
      inputExpanded: input ? input.getAttribute('aria-expanded') : null,
      controls: input ? input.getAttribute('aria-controls') : null,
    };
  });

  await p.evaluate(() => { const b = document.getElementById('palBtn'); if (b) b.focus(); });
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return !!(d && d.open); }, null, { timeout: 15000 });
  await p.waitForTimeout(300);

  const opened = await state();
  assert.ok(opened.open && opened.tag === 'DIALOG', 'the Search palette opens as a dialog');
  assert.equal(opened.modal, 'true', 'the palette says it is modal');
  assert.ok(opened.title.length > 0, 'the palette shows its title, got ' + JSON.stringify(opened.title));
  assert.ok(opened.name.length > 0, 'the palette dialog has an accessible name - it is announced as a nameless dialog without one');
  assert.equal(opened.name, opened.title, 'the dialog is named by its visible title, got ' + JSON.stringify(opened.name) + ' for a title of ' + JSON.stringify(opened.title));
  assert.ok(opened.inDialog && opened.focus === 'vpPalIn', 'opening the palette moves focus to its search field, got ' + opened.focus);
  assert.equal(opened.inputRole, 'combobox', 'the search field is a combobox');
  assert.equal(opened.inputExpanded, 'true', 'the combobox says its list is showing');
  assert.equal(opened.controls, 'vpPalList', 'the combobox points at the list it drives');
  assert.equal(opened.listRole, 'listbox', 'the results list is a listbox');
  assert.ok(opened.rowCount > 0, 'the list shows rows for the first screen, got ' + opened.rowCount);
  assert.equal(opened.options, opened.rowCount, 'every row is an option, got ' + opened.options + ' of ' + opened.rowCount);
  assert.equal(opened.selectedCount, 1, 'exactly one row is selected, got ' + opened.selectedCount);
  assert.equal(opened.activeDescendant, opened.selectedId, 'the combobox names the row the arrows are on, got ' + JSON.stringify(opened.activeDescendant) + ' for a selected row of ' + JSON.stringify(opened.selectedId));

  // ArrowDown moves the highlight, and the field has to follow it: a name that stays on the old row tells a reader the wrong one.
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(300);
  const moved = await state();
  assert.equal(moved.selectedCount, 1, 'still exactly one row is selected after ArrowDown, got ' + moved.selectedCount);
  assert.notEqual(moved.selectedId, opened.selectedId, 'ArrowDown moves the selected row');
  assert.equal(moved.activeDescendant, moved.selectedId, 'the combobox follows the arrows to the new row, got ' + JSON.stringify(moved.activeDescendant) + ' for ' + JSON.stringify(moved.selectedId));

  // A query narrows the list; the highlight has to land on a row that is still there.
  await p.keyboard.type('theme');
  await p.waitForTimeout(500);
  const typed = await state();
  assert.ok(typed.rowCount > 0 && typed.rowCount < opened.rowCount, 'typing narrows the list, got ' + typed.rowCount + ' of ' + opened.rowCount);
  assert.equal(typed.selectedCount, 1, 'exactly one row is selected after typing, got ' + typed.selectedCount);
  assert.equal(typed.activeDescendant, typed.selectedId, 'the combobox names the selected row after typing, got ' + JSON.stringify(typed.activeDescendant));

  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  const closed = await state();
  assert.equal(closed.open, false, 'Escape closes the palette');
  assert.equal(closed.focus, 'palBtn', 'Escape gives focus back to the Search button, got ' + closed.focus);
  console.log('PASS the Search palette keeps its combobox contract: name=' + JSON.stringify(opened.name) + ' rows=' + opened.rowCount + '->' + typed.rowCount + ' focusAfterEsc=' + closed.focus);
});
