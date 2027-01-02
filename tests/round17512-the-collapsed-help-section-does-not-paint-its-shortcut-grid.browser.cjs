// Round 17512 (w13): the help section is collapsed by default, and its shortcut grid - 24 rows built by the keymap card -
// was painted at boot anyway. Measured at 390x844: the help section paints 63 things in the five seconds after the app is
// ready while collapsed. The grid is painted when its own card opens or when help expands, and not before.
// This guard holds four things:
//   1. with help collapsed and the card closed, the grid holds no rows;
//   2. the What's new list is still painted with nothing opened, because four guards read it that way;
//   3. opening help paints the grid;
//   4. opening the keymap card on its own paints it too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const state = () => p.evaluate(() => {
    const grid = document.getElementById('kmGrid');
    const help = document.getElementById('help');
    return {
      collapsed: !!(help && help.classList.contains('sec-collapsed')),
      grid: grid ? grid.children.length : -1,
      whatsNew: document.querySelectorAll('#whatsNewList .wnew-item').length,
      card: !!document.getElementById('keymapCard'),
      cardOpen: !!(document.getElementById('keymapCard') || {}).open,
      helpOpen: !!(document.getElementById('help') && !document.getElementById('help').classList.contains('sec-collapsed')),
    };
  });

  await boot();
  await p.waitForTimeout(1200);
  const before = await state();
  assert.ok(before.collapsed, 'help starts collapsed in this guard, or the rest says nothing (' + JSON.stringify(before) + ')');
  assert.ok(before.card, 'the keymap card exists (' + JSON.stringify(before) + ')');
  assert.equal(before.grid, 0, 'a collapsed help section paints no shortcut grid (' + JSON.stringify(before) + ')');
  assert.ok(before.whatsNew >= 1, 'the What\'s new list is still painted with nothing opened (' + JSON.stringify(before) + ')');

  // 3. opening help paints the grid
  const opened = await p.evaluate(async () => {
    window.vpExpandSection('help');
    await new Promise((r) => setTimeout(r, 300));
    const grid = document.getElementById('kmGrid');
    return { grid: grid ? grid.children.length : -1 };
  });
  assert.ok(opened.grid > 0, 'expanding help paints the shortcut grid (' + JSON.stringify(opened) + ')');

  // 4. a fresh page: the card's own toggle paints it, with help still collapsed
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1000);
  const second = await state();
  assert.equal(second.grid, 0, 'the reload starts collapsed again, so the card path is tested from nothing (' + JSON.stringify(second) + ')');
  const toggled = await p.evaluate(async () => {
    const card = document.getElementById('keymapCard');
    card.open = true;
    await new Promise((r) => setTimeout(r, 400));
    const grid = document.getElementById('kmGrid');
    return { grid: grid ? grid.children.length : -1, open: card.open };
  });
  assert.ok(toggled.grid > 0, 'opening the keymap card on its own paints the grid (' + JSON.stringify(toggled) + ')');
  console.log('PASS a collapsed help section paints no shortcut grid (' + before.grid + '), What\'s new still paints (' + before.whatsNew + '), and the grid appears on expand (' + opened.grid + ') and on the card toggle (' + toggled.grid + ')');
});
