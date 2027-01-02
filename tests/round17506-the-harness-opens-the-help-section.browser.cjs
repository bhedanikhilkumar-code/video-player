// Round 17506 (lane w30): the harness opens the Help section even when a pointer click on its toggle cannot land.
//
// Measured on main (app-1.00c6c9af47.js): open() pointer-clicks #help .sec-toggle, which sits at y=6347 in a 6522 px
// document with a 720 px viewport; elementFromPoint finds nothing there and both scrollIntoViewIfNeeded + click and a
// plain click time out after 6-8 s while the page keeps rendering. Every guard that calls open() then fails inside the
// harness, and the failure reads like a product red.
//
// This guard calls open() and holds what a guard using it needs: Help open, its body visible, and a control inside it
// on screen. Red on main (the click times out), green with the fallback.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const run = () => async ({ p, boot, open }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true }));
  });
  await boot();
  await p.waitForTimeout(1400);
  const before = await p.evaluate(() => { const b = document.getElementById('help-body'); return { hidden: b ? b.hidden : null }; });
  assert.strictEqual(before.hidden, true, 'premise: the Help body starts hidden, so open() has something to do: ' + JSON.stringify(before));
  await open();                                  // <- the step that fails on main
  await p.waitForFunction(() => { const b = document.getElementById('help-body'); return !!b && !b.hidden; }, null, { timeout: 8000 })
    .catch(() => {});
  const after = await p.evaluate(() => {
    const b = document.getElementById('help-body');
    const chip = document.getElementById('updateCheckBtn');
    return { hidden: b ? b.hidden : null, helpClass: (document.getElementById('help') || {}).className || '',
      chipRects: chip ? chip.getClientRects().length : null };
  });
  assert.strictEqual(after.hidden, false, 'open() did not open the Help section: ' + JSON.stringify(after));
  assert.ok(!/sec-collapsed/.test(after.helpClass), 'the Help section still carries sec-collapsed: ' + JSON.stringify(after));
  assert.ok(after.chipRects > 0, 'a control inside the opened section is not on screen: ' + JSON.stringify(after));
  console.log('GREEN the-harness-opens-the-help-section |', JSON.stringify(after));
};

(async () => { await harness(run()); })().catch((e) => { console.error('HARNESS-FAIL', e && e.message); process.exit(1); });
