// Round 12402: saved settings the browser refused to store say what to do about it.
//
// The backup import writes the file's settings back one store at a time and notes a refusal rather than losing it. When one
// was refused the report said "Could not store the saved settings from that file - the browser refused the save." and
// stopped: true, and a dead end, because the rest of the backup has already been restored and nothing said that space or
// permission for this site to store is what lets those settings come back on the next import.
//
// The file is the app's own export. One settings store is removed from this device and its write refused, which is the state
// this line exists for.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const KEY = 'vp-lploops.v1';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((key) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem(key, JSON.stringify({ vid00000001: { a: 1, b: 2 } }));
  }, KEY);
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const path = await download.path();
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.ok(backup.settings && backup.settings[KEY] !== undefined, 'the export carries the settings store this test needs: ' + JSON.stringify(Object.keys(backup.settings || {}).slice(0, 16)));
  await p.evaluate((key) => {
    localStorage.removeItem(key);
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === key) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
  }, KEY);
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: fs.readFileSync(path) });
  /* Round 17352 (w3-storage): the import asks first and this never answered it, so the card kept the line it had and the
     guard read that as the app not reporting the refusal. The press is asserted now, before the line is read. */
  await p.waitForSelector('#vpAskBg button', { timeout: 10000 }).catch(() => {});
  const answered = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Import');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(answered, 'the import confirm was on screen to press');
  await p.waitForTimeout(3000);
  const report = await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.replace(/\s+/g, ' ').trim() : 'missing'; });
  assert.ok(report.indexOf('Could not store the saved settings from that file') >= 0, 'the refused settings are reported at all: ' + JSON.stringify(report.slice(0, 400)));
  assert.ok(report.indexOf('then import again') >= 0, 'the report says what to do before importing again: ' + JSON.stringify(report.slice(0, 400)));
  assert.deepEqual(errors, []);
  console.log('Round 12402: saved settings the browser refused say what to do before importing again');
}).catch(e => { console.error(e); process.exitCode = 1; });
