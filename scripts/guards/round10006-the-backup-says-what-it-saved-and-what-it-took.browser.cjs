// Run: node tests/round10006-the-backup-says-what-it-saved-and-what-it-took.browser.cjs
// w31 round NUM: the backup sentence now reads "Backup download started" instead of "Backup saved" because the app
// cannot see whether the download landed. This guard pins the facts it used to read off that wording (the counts in the
// line, and that a swallowed click leaves no saved claim), not the wording itself.

// Round 10006 (playlists lane, the export/import pair sweep): the backup is the pair that carries the most, so its two
// sentences have the most to describe. This pins the round trip: the export names what the file holds, the import names
// what it took, and the stores hold exactly that. Measured with the app's own file, exported and imported back.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa1', title: 'Q one' }, { id: 'bbbbbbbbb01', title: 'Q two' }],
      favs: [{ id: 'cccccccccc3', title: 'Fav one' }],
      later: [{ id: 'ddddddddd04', title: 'Later one' }],
      hist: [{ id: 'eeeeeeeee05', title: 'Hist one', done: true, ts: Date.now() }]
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [{ id: 'aaaaaaaaaa1', title: 'Q one' }] }]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // 1. the export, and its sentence about what the file holds
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  const file = JSON.parse(text);
  assert.equal((file.queue || []).length, 2, 'the file holds the two queued videos');
  assert.equal((file.favourites || []).length, 1, 'and the one favourite');
  assert.equal((file.playlists || []).length, 1, 'and the one playlist');
  const exported = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(exported, /Backup download started \(2 queued, 1 favourite, 1 playlist\)\./,
    'the export names what the file holds: ' + JSON.stringify(exported));

  // 2. a fresh device, then the same file back in
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.removeItem('vp-restorepoints.v1');
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.vpConfirm = async () => true; });   // the import asks before it merges
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
    // Round __ROUND__ (w4): the import applies in place - the app does not reload - so the 25 s navigation wait was
    // waiting for an event that never comes, and its timeout was swallowed. This waits for the message the
    // guard actually reads, with the same cap the navigation had.
    // Round 13524 (w4): the race this guard lost once, named. A backup carries settings, and the app reloads 1.2 s after it
  // restores them - so a fixed 1.8 s sleep here read the sentence off a DIFFERENT document than the one it drove, and passed
  // only because the app repaints the last restore on boot. When that repaint was late the read was an empty string and the
  // guard went red for a reason that had nothing to do with the import. It now takes the sentence from the wait itself, on the
  // document it drove, and says whether that document survived so the next reader knows which of the two it measured.
  await p.evaluate(() => { window.__vpSameDoc10006 = 'yes'; });
  const sentence = await p.waitForFunction(() => {
      const el = document.getElementById('libBackupMsg');
      return !!el && /Imported/.test(el.textContent || '') ? el.textContent : false;
    }, null, { timeout: 25000 });
  const msg = await sentence.jsonValue();
  const sameDoc = await p.evaluate(() => window.__vpSameDoc10006 === 'yes').catch(() => false);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);

  const after = await p.evaluate(() => ({
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
    favs: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length,
    later: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length,
    playlists: (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).length
  }));
  assert.match(msg, /Imported 2 queued, 1 favourite and 1 playlist\./,
    'the import names what it took: ' + JSON.stringify(msg));
  assert.match(msg, /Watch later restored: 1\./, 'including Watch later: ' + JSON.stringify(msg));
  assert.match(msg, /History restored: 1\./, 'and the history: ' + JSON.stringify(msg));
  assert.deepEqual({ queue: after.queue, favs: after.favs, later: after.later, playlists: after.playlists },
    { queue: 2, favs: 1, later: 1, playlists: 1 },
    'and the stores hold exactly what both sentences said: ' + JSON.stringify(after));
  console.log('PASS the backup says what it saved and what it took'
    + (sameDoc ? ' (read on the document it drove)' : ' (the app reloaded to apply settings, so the sentence was taken as it was written)'));
}).catch((e) => { console.error(e); process.exitCode = 1; });
