// Run with: node tests/round12764-lane13-the-playlist-import-names-its-own-files.test.cjs
//
// Round 12764 (lane 13): the playlist import's unreadable-file sentence was the library backup's sentence. A person who used
// Import playlist was told to "use a backup file made by this app" - a different door, and one that replaces the whole
// library rather than adding a playlist. The playlist door now names its own files, and the backup door keeps its own
// sentence, so the two doors stop advising each other's file.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const PLAYLIST_LINE = 'That file could not be read. Use an .m3u playlist or a playlist file made by this app.';
const BACKUP_LINE = 'That file could not be read. Use a backup file made by this app.';
const JUNK = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello, this is not a playlist\n') };

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1400);

  const read = () => p.evaluate(() => ({
    playlist: (document.getElementById('plMsg') || {}).textContent || '',
    backup: (document.getElementById('libBackupMsg') || {}).textContent || ''
  }));

  await p.locator('#plImportFile').setInputFiles(JUNK);
  await p.waitForTimeout(1200);
  const pl = await read();
  assert.equal(pl.playlist, PLAYLIST_LINE, 'the playlist import names its own files, not the backup door: ' + pl.playlist);
  assert.ok(!/backup file made by this app/.test(pl.playlist), 'and it does not send the person to a different door: ' + pl.playlist);

  await p.locator('#libImportFile').setInputFiles(JUNK);
  await p.waitForTimeout(1200);
  const lib = await read();
  assert.equal(lib.backup, BACKUP_LINE, 'the backup import still names a backup file: ' + lib.backup);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS each import door names its own files when the file cannot be read.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
