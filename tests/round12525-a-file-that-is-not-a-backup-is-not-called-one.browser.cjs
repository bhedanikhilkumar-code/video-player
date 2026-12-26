// Round 12525: a file that is not a backup is not called a file you already had.
//
// Importing a JSON file that carried no list rows - a settings file, another app's export - used to end with "Nothing new was
// added to your lists - this library already held every row in that file." The file held no rows at all, so a person restoring
// the wrong file was told they already had everything and stopped looking for the right one. The sentence now needs a file
// that actually carried list rows; the case it was written for, re-importing the app's own export, still says it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Keep me' }], favs: [], hist: [], later: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(600);
  const msg = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.replace(/\s+/g, ' ').trim() : ''; });

  // 1. a JSON file that is not a backup: the app must not claim the library already held it
  await p.setInputFiles('#libImportFile', { name: 'settings.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ theme: 'dark', speed: 1.25 })) });
  await p.waitForTimeout(1000);
  const notBackup = await msg();
  assert.doesNotMatch(notBackup, /already held every row/, 'a file with no rows is not called a file the library already held: ' + JSON.stringify(notBackup));
  assert.match(notBackup, /backup file made by this app|Nothing new/i, 'it points at the kind of file that works: ' + JSON.stringify(notBackup));

  // 2. the case the sentence was written for: the app's own export, re-imported into the library that made it
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Keep me' }] })) });
  await p.waitForTimeout(1500);
  const reimport = await msg();
  assert.match(reimport, /already held every row/, 're-importing the app\'s own export still says what it did: ' + JSON.stringify(reimport));
  assert.deepEqual(errors, []);
  console.log('Round 12525: a file that is not a backup is not called a file you already had');
}).catch(e => { console.error(e); process.exitCode = 1; });
