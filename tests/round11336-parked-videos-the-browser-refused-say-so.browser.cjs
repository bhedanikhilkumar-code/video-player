// Round 11336: parked videos the browser refused to store say what to do about it.
//
// The backup import restores the Archived shelf and checks whether the write held. When it did not, the report line said
// "Could not store the parked videos - the browser refused the save." and stopped there: true, and a dead end, because the
// rest of the backup has already been restored and nothing said that freeing space or allowing storage is what lets the
// shelf come back on the next import.
//
// The file this reads is the app's own export, not a hand-built object: the import refuses a file it cannot recognise, so a
// hand-built one would test the refusal instead of the shelf. The shelf is exported, the key is removed, and the same file
// is imported with the shelf's write refused - the state this report line exists for.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'later000001', title: 'Later one' }] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'park0000001', title: 'Parked one', archTs: 1700000000000 }]));
  });
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const path = await download.path();
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.ok(Array.isArray((backup.settings || {})['vp-archive388.v1']), 'the export carries the shelf this test needs: ' + JSON.stringify(Object.keys(backup.settings || {}).slice(0, 12)));
  await p.evaluate(() => {
    localStorage.removeItem('vp-archive388.v1');
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('vp-archive388') >= 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: fs.readFileSync(path) });
  /* Round 17351 (w3-storage): the import asks first and this never answered it, so the card kept the export's own line
     and the guard read that as the app not reporting the refused shelf. The press is asserted, and the line is polled
     rather than read once after a sleep. */
  await p.waitForSelector('#vpAskBg button', { timeout: 10000 }).catch(() => {});
  const pressed = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Import');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(pressed, 'the import confirm was on screen to press');
  let report = '';
  for (let i = 0; i < 40; i++) {
    report = await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.replace(/\s+/g, ' ').trim() : 'missing'; }).catch(() => report);
    if (report.indexOf('Could not store the parked videos') >= 0) break;
    await p.waitForTimeout(250);
  }
  assert.ok(report.indexOf('Could not store the parked videos') >= 0, 'the refused shelf is reported at all: ' + JSON.stringify(report.slice(0, 400)));
  assert.ok(report.indexOf('then import again') >= 0, 'the report says what to do before importing again: ' + JSON.stringify(report.slice(0, 400)));
  assert.deepEqual(errors, []);
  console.log('Round 11336: parked videos the browser refused say what to do before importing again');
}).catch(e => { console.error(e); process.exitCode = 1; });
