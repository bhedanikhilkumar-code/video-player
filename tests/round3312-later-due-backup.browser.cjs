// Watch by dates (round 250) promises on screen that a parked video's date "rides the
// backup like the rest of Watch later", and the import path already reads a `due` field.
// The export never wrote it, so a backup/restore on a new phone dropped every due date.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [{ id: 'abcdefghijk', title: 'Parked video', ts: Date.now() }], hist: [] })));
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  if (!await p.locator('#dueCard').evaluate(e => e.open)) await p.locator('#dueCard > summary').click();
  await p.locator('#dueList input[type=date]').fill('2026-12-20');
  await p.locator('#dueList input[type=date]').dispatchEvent('change');
  assert.equal(await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1')).later[0] || {}).due), '2026-12-20', 'the date did not save on the card');
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(data.later[0].due, '2026-12-20', 'the backup dropped the Watch by date');
  // And the import side must put it back on a device that has the video parked without a date.
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })));
  await boot();
  await p.locator('#libImportFile').setInputFiles({ name: 'due-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await p.locator('.vp-ask-card .vp-ask-row .chip').nth(1).click();
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).later[0].due), '2026-12-20', 'the import lost the Watch by date');
  assert.deepEqual(errors, []);
  console.log('PASS Watch by date rides the backup and comes back on import');
}).catch(e => { console.error(e); process.exitCode = 1; });
