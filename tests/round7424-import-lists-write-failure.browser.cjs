// Round 7424: the import counted and announced queue, favourites and playlists even when the
// device refused to store them. Round 3314 put every one-word setting through a writer that
// reports a failed write, but the main lists were still written by bare saveLib() and
// savePlaylists() calls whose result nobody read - so on a full device the card said
// "Imported 2 queued, 1 favourite and 1 playlist." while nothing was saved, and the lists
// were gone at the next open. A refused write now says so instead of counting.
const assert = require('node:assert/strict');
require('/downloads/vp/tests/round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const backup = { app: 'hd-video-player', version: 2, queue: [{ id: 'imp7424aaaa', title: 'Q one' }, { id: 'imp7424bbbb', title: 'Q two' }], favourites: [{ id: 'imp7424cccc', title: 'F one' }], playlists: [{ name: 'Mine', items: [{ id: 'imp7424dddd', title: 'P one' }] }] };
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  try { await p.locator('.vp-ask-card .vp-ask-row .chip').nth(1).click({ timeout: 2500 }); } catch (e) {}
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(1600);
  const msg = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.equal(/^Imported/.test(msg), false, 'the summary must not count lists the device refused to store: ' + msg);
  assert.match(msg, /storage is full or blocked/, 'the card must say the lists could not be saved: ' + msg);
  assert.match(toast, /storage is full or blocked/, 'the storage-full note must appear: ' + toast);
  assert.deepEqual(errors, []);
  console.log('PASS a refused list write is not reported as imported');
});
