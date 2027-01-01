// Round 12407: queue modes the browser refused to store say what to do about it.
//
// The backup import restores the queue modes - shuffle, repeat, auto - and notes a refusal rather than losing it. That line
// said "Could not store the queue modes from that file - the browser refused the save." and stopped: true, and a dead end,
// with the rest of the backup already restored and nothing said about what lets the modes come back.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const KEY = 'vp-queue-modes.v1';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((key) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem(key, JSON.stringify({ shuffle: true, repeat: false, auto: false }));
  }, KEY);
  await boot();
  await p.waitForTimeout(900);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const path = await download.path();
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.ok(backup.settings && backup.settings.queueModes && typeof backup.settings.queueModes === 'object', 'the export carries the queue modes in its settings block: ' + JSON.stringify(Object.keys(backup.settings || {}).slice(0, 14)));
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
  assert.ok(report.indexOf('Could not store the queue modes') >= 0, 'the refused modes are reported at all: ' + JSON.stringify(report.slice(0, 400)));
  assert.ok(report.indexOf('then import again') >= 0, 'the report says what to do before importing again: ' + JSON.stringify(report.slice(0, 400)));
  assert.deepEqual(errors, []);
  console.log('Round 12407: queue modes the browser refused say what to do before importing again');
}).catch(e => { console.error(e); process.exitCode = 1; });
