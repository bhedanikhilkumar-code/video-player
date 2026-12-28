// Round 13196 (w6): the "Only unwatched" chip on History, measured rather than assumed.
//
// History lists the videos this device has played, and this chip promises to leave out the ones already marked finished.
// The setting is off by default and no test in the tree named it. w19 measured the control clean; this is that
// measurement, so a later change to the history render cannot break it silently.
//
// What is driven: History holds two finished entries and one unfinished; the chip is pressed on and off and the rows are
// counted, then the page is reloaded with the chip left on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13196-only-unwatched-history-leaves-out-finished-rows.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], later: [], playlists: [],
        hist: [
          { id: 'dQw4w9WgXcQ', title: 'Finished early', t: 300, done: true },
          { id: 'aaaaaaaaaaa', title: 'Half watched', t: 40 },
          { id: 'oHg5SJYRHA0', title: 'Finished late', t: 180, done: true },
        ],
      }));
    } catch (e) {}
  });
  await boot();

  const rows = () => p.locator('#histList li.lib-item');
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);

  const chip = p.locator('#histUnwBtn');
  await chip.waitFor({ timeout: 10000 });
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await rows().count(), 3, 'History does not show all three with the chip off');

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.equal(await rows().count(), 1, 'the chip is on and a finished row is still listed');
  const left = (await rows().first().evaluate((el) => el.textContent || '')).replace(/\s+/g, ' ');
  assert.match(left, /Half watched/, 'the row left is not the unfinished one: ' + left);

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await rows().count(), 3, 'the chip is off and a row is still hidden');

  await chip.click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);
  assert.equal(await p.locator('#histUnwBtn').getAttribute('aria-pressed'), 'true', 'the chip did not survive the reload');
  assert.equal(await rows().count(), 1, 'after the reload a finished row is listed again');

  console.log('Round 13196: Only unwatched history leaves out the finished rows and survives a reload');
});
