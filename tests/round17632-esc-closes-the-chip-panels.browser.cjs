// Esc closes the app's two dialogs (#secAllDlg and #vpPal) and returns focus to the control that opened them. The four
// aria-expanded chip panels do not: measured on main, Enter opens each and moves focus into the panel, but Esc leaves
// aria-expanded true - even with focus moved onto the panel container - and only pressing the chip again closes it. One
// Escape rule for every panel a chip opens, with the chip focused again afterwards.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 20000 });

  const expanded = (id) => p.evaluate((b) => document.getElementById(b)?.getAttribute('aria-expanded'), id);
  const active = () => p.evaluate(() => (document.activeElement ? document.activeElement.id || document.activeElement.tagName : null));
  const cases = [['plPasteBtn', 'plPastePanel'], ['hxBtn', 'hxPanel'], ['calBtn', 'calPanel'], ['binBtn', 'binPanel']];

  for (const [chip, panel] of cases) {
    await p.evaluate((b) => document.getElementById(b).focus(), chip);
    await p.keyboard.press('Enter');
    let open = null;
    for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 200)); open = await expanded(chip); if (open === 'true') break; }
    assert.equal(open, 'true', chip + ' opens with Enter');
    const inPanel = await p.evaluate((pn) => { const e = document.getElementById(pn), a = document.activeElement; return !!(e && a && e.contains(a)); }, panel);
    assert.ok(inPanel, chip + ' moves focus into ' + panel);

    await p.keyboard.press('Escape');
    let closed = null;
    for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 200)); closed = await expanded(chip); if (closed === 'false') break; }
    assert.equal(closed, 'false', 'Esc closes ' + panel + ' the way it closes the palette, got aria-expanded=' + closed);
    let back = null;
    for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 150)); back = await active(); if (back === chip) break; }
    assert.equal(back, chip, 'and focus is back on ' + chip + ', got ' + back);

    // the chip still opens it again
    await p.keyboard.press('Enter');
    let again = null;
    for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 200)); again = await expanded(chip); if (again === 'true') break; }
    assert.equal(again, 'true', chip + ' opens the panel again after Esc closed it');
    await p.keyboard.press('Escape');
    for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 200)); if ((await expanded(chip)) === 'false') break; }
  }
  console.log('PASS round17632: Esc closes each of the four chip panels and hands focus back to its chip, and each chip opens its panel again afterwards');
});
