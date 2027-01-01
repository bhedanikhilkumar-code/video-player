// Round 10052: the library counts only the rows it can open.
//
// vp-library.v1 has thirteen readers and no cleaner, so each one decides for itself what a row is. A row's id is what makes
// it openable - the import validation and the de-duplicating list builder both require an eleven-character id - but the
// finish rate counted every row in history, so a store carrying two rows with unusable ids read "Finish rate: 75% - 4
// started" where the app can open two of those four, and the same store without them shows no finish rate at all.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (withGhosts) => p.evaluate((b) => {
    const hist = [{ id: 'aaaaaaaaaaa', done: true }, { id: 'bbbbbbbbbbb', done: false }];
    if (b) hist.push({ id: 'bad1', done: true }, { id: 'bad2', done: true });
    const lib = { favs: [], later: [], hist: hist, queue: [], pls: [] };
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600, plays: 3, firstDay: '2026-12-15', videos: { aaaaaaaaaaa: { secs: 600, plays: 3, title: 'Alpha' } }, days: { '2026-12-15': 600 }, hours: { 20: 600 } }));
  }, withGhosts);
  const read = () => p.evaluate(() => ((document.getElementById('statsInsight') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  await seed(false);
  await boot();
  await p.waitForTimeout(1300);
  const clean = await read();
  assert.ok(clean.length > 0, 'the control draws the insights line: ' + JSON.stringify(clean));

  await seed(true);
  await boot();
  await p.waitForTimeout(1300);
  const ghosts = await read();
  assert.equal(ghosts, clean, 'the insights line counts only the rows the app can open: ' + JSON.stringify(ghosts) + ' vs ' + JSON.stringify(clean));

  assert.deepEqual(errors, []);
  console.log('PASS the library counts only the rows it can open');
}).catch(e => { console.error(e); process.exitCode = 1; });
