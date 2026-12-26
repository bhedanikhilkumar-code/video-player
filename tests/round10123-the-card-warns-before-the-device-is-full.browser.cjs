// Round 10123: the storage card named what is stored and never how close the app is to the browser's limit, so the first
// word a person got about a full device was a write that failed - "Could not save: browser storage is full or blocked",
// after the fact. The card says it from 80% of the measured cap (5,200,000 characters, round 9420), with the one action
// that helps, and says nothing different when there is plenty of room.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const open = async () => {
    await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
    await p.waitForTimeout(600);
    return p.evaluate(() => (document.getElementById('storageHint298') || {}).textContent || '');
  };
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }], favs: [], hist: [], later: [] }));
  });
  await boot();
  const quiet = await open();
  assert.doesNotMatch(quiet, /Nearly full/, 'a card with room to spare does not warn: ' + quiet);
  // and the same card on a device close to the limit
  await p.evaluate(() => { localStorage.setItem('vp-lyrics.v1', JSON.stringify({ big: 'x'.repeat(4200000) })); });
  await boot();
  const warned = await open();
  assert.match(warned, /Nearly full/, 'a card close to the limit says so: ' + warned.slice(0, 160));
  assert.match(warned, /export a backup/, 'and names the action that helps: ' + warned.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS the storage card warns before the device is full, and only then');
}).catch(error => { console.error(error); process.exitCode = 1; });
