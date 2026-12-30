// A backup carries the media shelf, the saved media positions and the media collections, and the import result
// said only "Imported 0 queued, 0 favourites and 0 playlists." - so a person restoring a backup could not read
// whether their shelf or a collection came back, and one that was dropped would not be named there either.
// Each store is named with what landed now, and only when the file carried it.
// Round 9460.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://media.example.test/a.mp4', name: 'Clip A' }]));
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify([{ url: 'https://media.example.test/a.mp4', time: 42, duration: 300 }]));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ id: 'c1', name: 'Set one', items: [{ url: 'https://media.example.test/a.mp4', name: 'Clip A' }] }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const exportBackup = async () => {
    await p.evaluate(() => { window.__cap9460 = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap9460 = t; }); } catch (e) {} return o(b); }; });
    await p.evaluate(() => document.getElementById('libExport').click());
    await p.waitForFunction(() => window.__cap9460 !== null, null, { timeout: 20000 });
    return p.evaluate(() => window.__cap9460);
  };
  const importBackup = async (text, name) => {
    await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
    await p.setInputFiles('#libImportFile', { name: name, mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
    await p.waitForTimeout(2500);
    return p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.trim());
  };
  const clearMedia = () => p.evaluate(() => { ['vp-media-shelf346.v1', 'vp-media-progress347.v1', 'vp-media-collections349.v1'].forEach(function (k) { localStorage.removeItem(k); }); });

  // A backup that carries all three names all three.
  await seed();
  await boot();
  const full = await exportBackup();
  await clearMedia();
  await boot();
  const said = await importBackup(full, 'backup.json');
  assert.match(said, /Media shelf restored: 1\./, 'the shelf is named (' + said + ')');
  assert.match(said, /Saved media positions restored: 1\./, 'the saved positions are named (' + said + ')');
  assert.match(said, /Media collections restored: 1\./, 'the collections are named (' + said + ')');
  const back = await p.evaluate(() => ({
    shelf: (JSON.parse(localStorage.getItem('vp-media-shelf346.v1') || '[]') || []).length,
    pos: (JSON.parse(localStorage.getItem('vp-media-progress347.v1') || '[]') || []).length,
    coll: (JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]') || []).length
  }));
  assert.deepEqual(back, { shelf: 1, pos: 1, coll: 1 }, 'and all three really came back (' + JSON.stringify(back) + ')');

  // A backup that carries none of them says nothing about them rather than reporting zero.
  await clearMedia();
  await boot();
  const bare = await exportBackup();
  const saidBare = await importBackup(bare, 'bare.json');
  assert.equal(/Media shelf restored/.test(saidBare), false, 'no shelf line when the file had no shelf (' + saidBare + ')');
  assert.equal(/Saved media positions restored/.test(saidBare), false, 'no positions line (' + saidBare + ')');
  assert.equal(/Media collections restored/.test(saidBare), false, 'no collections line (' + saidBare + ')');
});
