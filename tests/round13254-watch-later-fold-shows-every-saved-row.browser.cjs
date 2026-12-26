// GUARD-BUDGET: 80 s - measured 22 s alone on 2026-12-22; 40 saved rows are painted twice and the page is reloaded. Raised to 80 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13254 (w6): the Show all / Show less fold on Watch later, measured rather than assumed.
//
// The chip promises that the first 30 saved rows are followed by a fold button that opens the rest, and that the choice
// survives a reload. The setting is off by default and no test in the tree presses it.
//
// What is driven: Watch later holds 40 saved videos; the fold button is read and pressed on and off, the item rows
// counted either side, then the page is reloaded with the fold left open.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13254-watch-later-fold-shows-every-saved-row.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const later = [];
  for (let i = 1; i <= 40; i++) later.push({ id: 'foldrow00' + String(i).padStart(2, '0'), title: 'Saved row ' + i });
  await c.addInitScript((rows) => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], favs: [], playlists: [], hist: [], later: rows }));
    } catch (e) {}
  }, later);
  await boot();

  const rows = () => p.locator('#laterList li:not(.fav-fold-row)');
  const fold = () => p.locator('#laterFoldBtn324');
  const openLibrary = async () => {
    await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
    await p.waitForTimeout(500);
  };
  await openLibrary();

  await fold().waitFor({ timeout: 10000 });
  assert.equal(await rows().count(), 30, 'Watch later shows the first thirty rows with the fold closed');
  let label = ((await fold().textContent()) || '').replace(/\s+/g, ' ').trim();
  assert.match(label, /Show all \(10 more\)/, 'the fold button does not name the ten rows it holds back: ' + label);

  await fold().click();
  await p.waitForTimeout(400);
  assert.equal(await rows().count(), 40, 'the fold is open and the last ten saved videos are still not listed');
  label = ((await fold().textContent()) || '').replace(/\s+/g, ' ').trim();
  assert.match(label, /Show less/, 'the open fold does not offer to close again: ' + label);

  await fold().click();
  await p.waitForTimeout(400);
  assert.equal(await rows().count(), 30, 'the fold is closed and the list is still showing every row');

  await fold().click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await openLibrary();
  await fold().waitFor({ timeout: 10000 });
  assert.equal(await rows().count(), 40, 'after the reload the open fold is closed again');

  console.log('Round 13254: the Watch later fold opens the last ten rows and survives a reload');
});
