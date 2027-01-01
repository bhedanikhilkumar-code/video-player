// Round 16288 (w11): the Recommended card only lists files.
//
// Measured on the base: a store holding two real files and one stray key painted a third row titled "garbage" -
// "Opened once", with a Play button for a file the app never had - and that key counted against the 40-file cap.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

test(async ({ p, boot }) => {
  const hist = {
    'file:a.mp4|100|1': { t: Date.now() - 5000, p: 30, d: 60 },
    'file:b.mp4|200|2': { t: Date.now() - 4000, p: 10, d: 120 },
    'garbage': { t: Date.now() - 3000 },
  };
  await p.evaluate((hist) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify(hist));
  }, hist);
  await boot();
  const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#lpRecs505 li'))
    .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  assert.equal(rows.length, 2, 'two files, two rows: ' + JSON.stringify(rows));
  assert.equal(rows.some((t) => /garbage/i.test(t)), false, 'no row for the stray key: ' + JSON.stringify(rows));
  const store = await p.evaluate(() => { try { return Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')); } catch (e) { return ['unreadable']; } });
  assert.equal(store.indexOf('garbage'), -1, 'and the stray key is gone from the store: ' + JSON.stringify(store));
});
