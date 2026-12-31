// Round 8246: importing a single-playlist export through Import backup said "Nothing new to import - use a backup file
// made by this app", which reads as if the file held nothing. The file holds a playlist; the Check backup chip beside
// it already names that and points at Import playlist. The import now says the same, and changes nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const file = { app: 'hd-video-player', type: 'playlist', version: 1, exportedAt: new Date().toISOString(), name: 'Mix 8246', items: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }] };

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; var m = document.getElementById('libBackupMsg'); if (m) m.textContent = ''; });
  await p.locator('#libImportFile').setInputFiles({ name: 'playlist-mix.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(msg, /one exported playlist, not a full backup/, 'the import names the file for what it is: ' + JSON.stringify(msg));
  assert.doesNotMatch(msg, /Nothing new to import/, 'and does not say the file holds nothing: ' + JSON.stringify(msg));

  // and nothing changed: no playlist, no queue
  const state = await p.evaluate(() => ({
    pl: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length,
    q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length
  }));
  assert.equal(state.pl, 0, 'no playlist was added by the backup import: ' + JSON.stringify(state));
  assert.equal(state.q, 0, 'and nothing was queued: ' + JSON.stringify(state));
  assert.deepEqual(errors, []);
  console.log('PASS a playlist file imported as a backup is named for what it is');
}).catch(e => { console.error(e); process.exitCode = 1; });
