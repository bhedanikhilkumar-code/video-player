// Backup check and import rejected a backup file that starts with a UTF-8 byte
// order mark, which some editors (e.g. older Windows Notepad) add when the file
// is opened and saved. The JSON itself is untouched, so both paths must accept it.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const backup = '\uFEFF' + JSON.stringify({ app: 'hd-video-player', queue: [{ id: 'abcdefghijk', title: 'Test song' }], favourites: [], playlists: [] });
  const check = await p.evaluate(t => window.__vpCheckBackup(t), backup);
  assert.ok(check.startsWith('✅'), check);
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup, 'utf8') });
  // Round-243 pre-import summary: confirm the additions.
  await p.locator('.vp-ask-card .vp-ask-row .chip').nth(1).click();
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  const msg = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.ok(msg.startsWith('Imported'), msg);
  console.log('PASS backup check and import accept a BOM-prefixed file');
}).catch(e => { console.error(e); process.exitCode = 1; });
