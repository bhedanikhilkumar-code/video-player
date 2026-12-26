// Round 13195 (w6): the "Only unwatched" chip on Favourites, measured rather than assumed.
//
// The chip promises to show only the favourites that have not been finished, and it counts a favourite as watched either
// way the app records it: the item marked done itself, or a finished entry in the history. The setting is off by default
// and no test in the tree named it. w19 measured the control clean; this is that measurement, so a later change to the
// favourites render cannot break it silently.
//
// What is driven: Favourites holds one item marked done, one whose history entry is finished and one untouched; the chip is
// pressed on and off and the rows are counted, then the page is reloaded with the chip left on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13195-only-unwatched-favourites-hide-both-kinds-of-watched.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], later: [], playlists: [],
        favs: [
          { id: 'dQw4w9WgXcQ', title: 'Marked done itself', done: true },
          { id: 'oHg5SJYRHA0', title: 'Finished in history' },
          { id: 'aaaaaaaaaaa', title: 'Untouched one' },
        ],
        hist: [{ id: 'oHg5SJYRHA0', title: 'Finished in history', t: 200, done: true }],
      }));
    } catch (e) {}
  });
  await boot();

  const rows = () => p.locator('#favList li');
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);

  const chip = p.locator('#favUnwBtn');
  await chip.waitFor({ timeout: 10000 });
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await rows().count(), 3, 'Favourites does not show all three with the chip off');

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.equal(await rows().count(), 1, 'the chip is on and a watched favourite is still listed');
  const left = (await rows().first().innerText()).replace(/\s+/g, ' ');
  assert.match(left, /Untouched one/, 'the row left is not the untouched one: ' + left);

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await rows().count(), 3, 'the chip is off and a favourite is still hidden');

  await chip.click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);
  assert.equal(await p.locator('#favUnwBtn').getAttribute('aria-pressed'), 'true', 'the chip did not survive the reload');
  assert.equal(await rows().count(), 1, 'after the reload a watched favourite is listed again');

  console.log('Round 13195: Only unwatched favourites hides both kinds of watched and survives a reload');
});
