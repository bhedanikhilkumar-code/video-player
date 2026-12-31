/* Round 16896 (w19): before a backup is imported, the preview says the page will reload and what that costs. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0', C = 'kJQP7kiw5Fk', D = 'aaaaaaaaaaa';
  const seed = (queue) => p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], qcur: rows.length ? rows[0].id : null }));
  }, queue);
  const boot = async () => {
    await p.reload({ waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };
  await seed([{ id: A, title: 'a' }, { id: B, title: 'b' }, { id: C, title: 'c' }, { id: D, title: 'd' }]);
  await boot();
  // a real export of this device, so the file is the app's own
  const dl = p.waitForEvent('download', { timeout: 20000 });
  await p.locator('#libExport').click({ timeout: 10000 });
  const d = await dl;
  const path = require('path').join(require('os').tmpdir(), 'round-import-preview-' + Date.now() + '.json');
  await d.saveAs(path);
  // the device loses a row the file still carries, so the file would change a list and the preview is shown
  await seed([{ id: A, title: 'a' }, { id: B, title: 'b' }, { id: C, title: 'c' }]);
  await boot();
  const fc = p.waitForEvent('filechooser', { timeout: 15000 });
  await p.locator('#libCheck').click({ timeout: 10000 });
  (await fc).setFiles(path);
  await p.waitForFunction(() => {
    const el = document.getElementById('libBackupMsg');
    return el && /Backup from/i.test(el.textContent || '');
  }, null, { timeout: 20000, polling: 60 });
  const line = await p.evaluate(() => (document.getElementById('libBackupMsg').textContent || '').replace(/\s+/g, ' ').trim());
  assert.match(line, /reloads/i, 'the preview says the import reloads the page: ' + JSON.stringify(line));
  assert.match(line, /playing now stops/i, 'the preview says a video playing now stops: ' + JSON.stringify(line));
  assert.match(line, /queue/i, 'the preview names the queue as kept: ' + JSON.stringify(line));
  assert.match(line, /current row/i, 'the preview names the current row as kept: ' + JSON.stringify(line));
  // the sentence rides the same summary the check has always shown, and the summary still says the file is good
  assert.match(line, /Looks good/i, 'the check still calls a readable file good: ' + JSON.stringify(line));
  console.log('the backup check says the page reloads, that a playing video stops, and what stays');
});
