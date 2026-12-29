// GUARD-BUDGET: 70 s - measured 19 s alone on 2026-12-22, plus the reload. Raised to 70 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13311 (w6): the Gallery view chip, measured rather than assumed.
//
// The chip promises that every library list turns into a grid of big picture cards while it is on, that it turns back,
// and that the choice survives a reload. The setting is off by default and the only test that names it checks which
// settings row the chip sits in.
//
// What is driven: Watch later holds two saved videos; the chip is pressed on and off, the root class and the list's own
// display read either side, then the page is reloaded with the chip left on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13311-gallery-view-turns-the-lists-into-cards.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], hist: [],
        later: [{ id: 'galrow00001', title: 'Saved one' }, { id: 'galrow00002', title: 'Saved two' }],
      }));
    } catch (e) {}
  });
  await boot();

  const openLibrary = async () => {
    await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
    await p.waitForTimeout(600);
  };
  const look = () => p.evaluate(() => ({
    cls: document.documentElement.classList.contains('gal288'),
    display: getComputedStyle(document.getElementById('laterList')).display,
    pressed: (document.getElementById('galBtn288') || {}).getAttribute ? document.getElementById('galBtn288').getAttribute('aria-pressed') : null,
  }));
  await openLibrary();

  const chip = p.locator('#galBtn288');
  await chip.waitFor({ timeout: 10000 });
  let s = await look();
  assert.equal(s.cls, false, 'the gallery class is on the page with the chip off');
  assert.notEqual(s.display, 'grid', 'the list is already a grid with the chip off: ' + s.display);
  assert.equal(s.pressed, 'false', 'the chip does not start off');

  await chip.click();
  await p.waitForTimeout(400);
  s = await look();
  assert.equal(s.pressed, 'true', 'the chip did not turn on');
  assert.equal(s.cls, true, 'the chip is on and the gallery class is not on the page');
  assert.equal(s.display, 'grid', 'the chip is on and the list is still rows: ' + s.display);

  await chip.click();
  await p.waitForTimeout(400);
  s = await look();
  assert.equal(s.pressed, 'false', 'the chip did not turn off');
  assert.equal(s.cls, false, 'the chip is off and the gallery class is still on the page');
  assert.notEqual(s.display, 'grid', 'the chip is off and the list is still a grid: ' + s.display);

  await chip.click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await openLibrary();
  s = await look();
  assert.equal(s.pressed, 'true', 'the chip did not survive the reload');
  assert.equal(s.cls, true, 'after the reload the gallery class is gone again');
  assert.equal(s.display, 'grid', 'after the reload the list is back to rows: ' + s.display);

  console.log('Round 13311: gallery view: the lists turn into cards, turn back, and survive a reload');
});
