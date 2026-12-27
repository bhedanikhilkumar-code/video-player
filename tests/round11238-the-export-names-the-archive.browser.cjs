// Round 11238: the backup file carries the archived shelf - since round 10153 an import merges those rows back into the
// w31 round NUM: the backup sentence now reads "Backup download started" instead of "Backup saved" because the app
// cannot see whether the download landed. This guard pins the facts it used to read off that wording (the counts in the
// line, and that a swallowed click leaves no saved claim), not the wording itself.

// shelf - and the summary shown when the file is saved named the queue, favourites, history, Watch later, the bin, the
// moments, the notes, the media shelf and a dozen other stores, and never the shelf. A person saving a backup could not
// read whether the videos they had parked were in it, and the shelf holds up to 200 of them.
// Observable: export a device with two parked videos and the line says "Archive included: 2." the same way it says what
// else the file carries.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'fav00000001', title: 'Fav one' }], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([
      { id: 'ark00000001', title: 'Parked one', archTs: 1700000000000 },
      { id: 'ark00000002', title: 'Parked two', archTs: 1700000000001 }
    ]));
  });
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  await p.waitForTimeout(900);
  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.replace(/\s+/g, ' ').trim());
  const inFile = (file.settings && Array.isArray(file.settings['vp-archive388.v1'])) ? file.settings['vp-archive388.v1'].length : 0;
  assert.equal(inFile, 2, 'the file really carries the two parked videos: ' + inFile);
  assert.match(msg, /^Backup download started/, 'the summary is the backup line: ' + msg.slice(0, 80));
  assert.match(msg, /Archive included: 2\./, 'and it names the shelf it carries: ' + msg);
  assert.deepEqual(errors, []);
  console.log('PASS the export names the archive it carries');
}).catch(error => { console.error(error); process.exitCode = 1; });
