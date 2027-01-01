// Round 10139: a backup is what a person keeps before wiping a phone, so the Archived shelf has to be in the file.
// Measured on the tip before writing it: the app's own Export button writes the parked row into `settings` under its
// own store key (vp-archive388.v1), with its archTs on the entry, beside the Watch later row at the top level. The
// archive is not a top-level field, which is worth pinning: a change that moved it, or dropped it, would leave a file
// that still looks complete and a shelf that comes back empty. This reads the real downloaded file, not a hand-built
// object, so it fails if the export stops carrying the shelf.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'later000001', title: 'Later one' }] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'park0000001', title: 'Parked one', archTs: 1700000000000 }]));
  });
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(backup.app, 'hd-video-player', 'the file says what made it: ' + backup.app);
  assert.deepEqual(backup.later.map(x => x.title), ['Later one'], 'the Watch later row is at the top level');
  assert.ok(backup.settings && typeof backup.settings === 'object', 'the file carries a settings block');
  const shelf = backup.settings['vp-archive388.v1'];
  assert.ok(Array.isArray(shelf), 'the parked row rides that block under the shelf store key: ' + JSON.stringify(Object.keys(backup.settings).slice(0, 12)));
  assert.deepEqual(shelf.map(x => x.title), ['Parked one'], 'with the row that was parked: ' + JSON.stringify(shelf));
  assert.equal(shelf[0].archTs, 1700000000000, 'and the time it was parked, so it does not come back as a fresh archive');
  assert.equal(shelf[0].id, 'park0000001', 'and its id, so the row is the same row on the other device');
  assert.deepEqual(errors, []);
  console.log('PASS a backup carries the parked row with its parked time');
}).catch(error => { console.error(error); process.exitCode = 1; });
