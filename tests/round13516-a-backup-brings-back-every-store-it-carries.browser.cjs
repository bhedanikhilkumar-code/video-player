// GUARD-BUDGET: 60 s - it exports a file, wipes the device and imports it back; the export round trip measured ~25 s.
//
// Round 13516 (w9): every store the backup carries comes back when the file is imported.
//
// The app keeps two hand-written lines for a saved store - the export's keys and the restore's - and round 13090 is what
// happens when only one of them is updated: the most-watched store went into the file and, for a while, would not have come
// back. Nobody drove the round trip, so the only checks that could notice were static inventories, and two of them
// (round9487, round8269) were still red on main because they cannot see an explicit per-store line.
//
// So this drives it: seed stores with values that could not be there by default, export the app's own file, wipe the device,
// import the same file, and require every seeded store back with the same content. A store added to the export line and not
// to the restore fails here by name.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // The seed list is the coverage. Each value is unmistakable, so a store that comes back empty cannot pass for one that
  // came back, and each shape is one the app's own readers accept. Every id is an 11-character video id, which is the
  // one rule every reader of these stores shares - a 12-character fixture id is refused in silence and reads as a bug.
  const SEED = {
    'vp-library.v1': { queue: [{ id: 'aaaaaaaaaa1', title: 'Q one' }], favs: [], later: [], hist: [] },
    'vp-playlists.v1': [{ name: 'Study', items: [{ id: 'aaaaaaaaaa1', title: 'Q one' }] }],
    'vp-notes.v1': { aaaaaaaaaa1: 'a note the backup should carry' },
    'vp-tnotes306.v1': { aaaaaaaaaa1: [{ t: 7, x: 'a timed note', w: 1 }] },
    // the heat store is cleaned on the way in (a bucket is a list of positions), so its mark is the video pair it keys
    'vp-hot288.v1': { 'aaaaaaaaaa1|aaaaaaaaaa1': { b: [3] } }
  };

  await p.evaluate((seed) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    Object.keys(seed).forEach((k) => localStorage.setItem(k, JSON.stringify(seed[k])));
  }, SEED);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const before = await p.evaluate((keys) => {
    const out = {};
    keys.forEach((k) => { out[k] = localStorage.getItem(k); });
    return out;
  }, Object.keys(SEED));
  Object.keys(SEED).forEach((k) => {
    assert.ok(before[k], 'premise: ' + k + ' must be on the device before the export, it read ' + JSON.stringify(before[k]));
  });

  // 1. the app's own file
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
  const text = fs.readFileSync(await dl.path(), 'utf8');

  // 2. a fresh device: everything gone, not just the stores in the seed list
  await p.evaluate(() => { localStorage.clear(); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const wiped = await p.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null), Object.keys(SEED));
  assert.deepEqual(wiped, [], 'premise: the device is empty before the import, these survived: ' + JSON.stringify(wiped));

  // 3. the same file back in
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
  await nav;
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
  await p.waitForTimeout(1800);

  // 4. every seeded store comes home with the same content
  const after = await p.evaluate((keys) => {
    const out = {};
    keys.forEach((k) => { out[k] = localStorage.getItem(k); });
    return out;
  }, Object.keys(SEED));
  // A store that comes back is normalised on the way in - the library gains its qcur and its key order - so the check is
  // the seeded content, not a byte comparison. Each mark is a value that could only have come from the file.
  const MARK = {
    'vp-library.v1': 'Q one',
    'vp-playlists.v1': 'Study',
    'vp-notes.v1': 'a note the backup should carry',
    'vp-tnotes306.v1': 'a timed note',
    'vp-hot288.v1': 'aaaaaaaaaa1|aaaaaaaaaa1'
  };
  const lost = Object.keys(SEED).filter((k) => after[k] === null);
  assert.deepEqual(lost, [], 'these stores were exported and did not come back: ' + lost.join(', '));
  Object.keys(SEED).forEach((k) => {
    assert.ok(after[k].indexOf(MARK[k]) >= 0, k + ' came back without the content the file carried: ' + after[k]);
  });

  console.log('OK the backup brought back all ' + Object.keys(SEED).length + ' seeded stores: ' + Object.keys(SEED).join(', '));
});
