// Round 12305: saved rows the browser refused to store say what to do about it.
//
// The backup import writes the file's raw stores back and counts the refusals. When any of them was refused the report said
// "Could not store the saved rows from that file - the browser refused the save." and stopped there: true, and a dead end,
// because the rest of the backup has already been restored and nothing said that space or permission for this site to
// store is what lets those rows come back on the next import.
//
// The file is the app's own export, not a hand-built object: the import refuses a file it cannot recognise. One store the
// export carries is removed from this device and its write refused, which is the state this line exists for.
const fs = require('fs');
const assert = require('node:assert/strict');
const KEY = 'vp-scratch.v1';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((key) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem(key, JSON.stringify({ text: 'a scratch note' }));
  }, KEY);
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const path = await download.path();
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.ok(backup.settings && backup.settings[KEY] !== undefined, 'the export carries the store this test needs: ' + JSON.stringify(Object.keys(backup.settings || {}).slice(0, 14)));
  await p.evaluate((key) => {
    localStorage.removeItem(key);
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === key) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
  }, KEY);
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: fs.readFileSync(path) });
  await p.waitForTimeout(3000);
  const report = await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.replace(/\s+/g, ' ').trim() : 'missing'; });
  assert.ok(report.indexOf('Could not store the saved rows from that file') >= 0, 'the refused rows are reported at all: ' + JSON.stringify(report.slice(0, 400)));
  assert.ok(report.indexOf('then import again') >= 0, 'the report says what to do before importing again: ' + JSON.stringify(report.slice(0, 400)));
  assert.deepEqual(errors, []);
  console.log('Round 12305: saved rows the browser refused say what to do before importing again');
}).catch(e => { console.error(e); process.exitCode = 1; });
