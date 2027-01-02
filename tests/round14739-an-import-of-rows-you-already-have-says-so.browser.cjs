// Round 14739 (w5): an import of rows the library already held blamed the file.
// A backup whose every row this library already has adds nothing, and the import said "Nothing new to import - use a
// backup file made by this app." over a file the app had written itself and had read completely. Measured: a library
// holding one favourite, importing a backup of that same row, answered with that sentence while the app already carries
// "Nothing new was added to your lists - this library already held every row in that file." for exactly this case.
// The control below keeps the other half honest: a file that carries no rows at all still gets the original sentence.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const importFile = async (backup, seedRow) => {
    await p.evaluate((s) => {
      try {
        if (s) localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [s], later: [], hist: [], pls: [] }));
        else localStorage.removeItem('vp-library.v1');
      } catch (e) {}
    }, seedRow || null);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await p.waitForTimeout(1400);
    // The confirm card only stands when the file would add something; a file with nothing to add answers at once.
    await p.evaluate(() => {
      const b = [...document.querySelectorAll('.vp-ask-card button')].find((x) => /^import$/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    await p.waitForTimeout(2200);
    return p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  };
  const row = { id: 'dQw4w9WgXcQ', title: 'same video' };
  const held = await importFile({ exportedAt: Date.now(), queue: [], favourites: [row], later: [], history: [], playlists: [] }, row);
  assert.ok(!/use a backup file made by this app/i.test(held), 'a file of this app\'s own rows is not called someone else\'s (' + JSON.stringify(held) + ')');
  assert.ok(/already held every row in that file/i.test(held), 'and the import says the library already held them (' + JSON.stringify(held) + ')');
  const empty = await importFile({ exportedAt: Date.now(), queue: [], favourites: [], later: [], history: [], playlists: [] }, null);
  assert.ok(/use a backup file made by this app/i.test(empty), 'a file that carries no rows still gets the sentence it always had (' + JSON.stringify(empty) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS an import of rows the library already held says so, and a file with no rows keeps the old sentence');
});
