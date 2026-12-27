// A full device used to drop imported sections in silence: the ratings, the recent-downloads
// list, the queue modes, the one-word settings and the raw keys were written inside a bare
// catch, so the summary still read "Ratings restored: 1" and the rating was gone at the next
// open, with no warning. Every imported write now goes through one writer that shows the
// app's storage-full note, and nothing it could not store is counted as restored.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-rate.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const backup = { app: 'hd-video-player', version: 2, queue: [], favourites: [], playlists: [], ratings: { abcdefghijk: 4 } };
  await p.locator('#libImportFile').setInputFiles({ name: 'ratings-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  try { await p.locator('.vp-ask-card .vp-ask-row .chip').nth(1).click({ timeout: 2500 }); } catch (e) {}
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(1600);
  const msg = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.equal(/Ratings restored/.test(msg), false, 'the summary must not claim a rating that was not stored: ' + msg);
  assert.match(toast, /storage is full or blocked/, 'the storage-full note must appear');
  assert.deepEqual(errors, []);
  console.log('PASS an imported section the device refused is not reported as restored');
}).catch(e => { console.error(e); process.exitCode = 1; });
