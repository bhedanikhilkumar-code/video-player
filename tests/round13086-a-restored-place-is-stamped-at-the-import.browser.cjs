// Round 13086 (w19): a place restored from a backup is stamped at the moment of the import, so it is not evict-first.
//
// A backup written by a build before the activity stamp existed carries places with no `a`. Restored verbatim, every one
// of them looked like the oldest place in the store, and the first writes after the restore threw the backup away - the
// opposite of what the person restored it for. The moment of the import is a real fact about those places, so that is
// the stamp they get; a place that already carries one keeps it untouched.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const file = {
    app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [], history: [], bin: [],
    settings: { 'vp-lp-pos.v1': {
      'file:legacy-a.wav|100|11': { t: 60 },
      'file:legacy-b.wav|100|12': 45,
      'file:stamped.wav|100|13': { t: 30, a: 1700000000000 }
    } }
  };
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForTimeout(500);
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const before = Date.now();
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file), 'utf8') });
  await nav;
  assert.ok(await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
    'round13086-a-restored-place-is-stamped-at-the-import: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
    + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
  await p.waitForTimeout(1500);
  const store = await p.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'); } catch (e) { return {}; }
  });
  const stamp = (k) => { const e = store[k]; return (e && typeof e === 'object' && typeof e.a === 'number') ? e.a : null; };
  assert.ok(stamp('file:legacy-a.wav|100|11') !== null, 'a restored place that carried no stamp is stamped at import: ' + JSON.stringify(store['file:legacy-a.wav|100|11']));
  assert.ok(stamp('file:legacy-a.wav|100|11') >= before - 2000, 'and the stamp is the moment of the import, not an old one: ' + stamp('file:legacy-a.wav|100|11'));
  assert.ok(stamp('file:legacy-b.wav|100|12') !== null, 'the number-form place is stamped too: ' + JSON.stringify(store['file:legacy-b.wav|100|12']));
  assert.equal(stamp('file:stamped.wav|100|13'), 1700000000000, 'and a place that arrived with a stamp keeps it: ' + stamp('file:stamped.wav|100|13'));
  console.log('PASS a restored place is stamped at the import');
}).catch((e) => { console.error(e); process.exitCode = 1; });
