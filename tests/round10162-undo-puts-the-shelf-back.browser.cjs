// Round 10162: an import that merges parked rows is undone by the "Undo last import" chip, and the undo has to put the
// shelf back exactly - the rows the device had, in the order it had them, and nothing the file brought. Measured on the
// tip: a device with two parked rows imported a backup carrying three, the shelf went to five, the undo chip appeared,
// and clicking it put the two back and dropped the three, with the chip count following.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  await p.evaluate((rows) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
  }, parked(3, 'fileprk'));
  await boot();
  await p.waitForTimeout(800);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  // the device: two parked rows of its own, and no undo chip yet
  await p.evaluate((rows) => { localStorage.setItem('vp-archive388.v1', JSON.stringify(rows)); }, parked(2, 'devpark'));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  const before = await p.evaluate(() => ({
    titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
    chip: document.getElementById('laterArchBtn388').textContent.trim(),
    undoHidden: document.getElementById('libUndoImport').hidden
  }));
  assert.deepEqual(before.titles, ['devpark 0', 'devpark 1'], 'the device starts with its own two parked rows: ' + JSON.stringify(before.titles));
  assert.equal(before.undoHidden, true, 'and no undo chip before an import');
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(file));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(2800);
  const after = await p.evaluate(() => ({
    titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
    chip: document.getElementById('laterArchBtn388').textContent.trim(),
    undoHidden: document.getElementById('libUndoImport').hidden,
    undoLabel: (document.getElementById('libUndoImport') || {}).textContent.trim()
  }));
  assert.equal(after.titles.length, 5, 'the import adds the three to the two: ' + JSON.stringify(after.titles));
  assert.match(String(after.chip).trim(), /* iconPassW3 */ /Archived \(\d+\)$/, 'and the chip counts five: ' + after.chip);
  assert.equal(after.undoHidden, false, 'and the undo chip is offered: ' + after.undoLabel);
  await p.evaluate(() => document.getElementById('libUndoImport').click());
  await p.waitForTimeout(3200);
  const undone = await p.evaluate(() => ({
    titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
    chip: document.getElementById('laterArchBtn388').textContent.trim(),
    undoHidden: document.getElementById('libUndoImport').hidden
  }));
  assert.deepEqual(undone.titles, ['devpark 0', 'devpark 1'], 'the undo puts back exactly the two rows the device had: ' + JSON.stringify(undone.titles));
  assert.match(String(undone.chip).trim(), /* iconPassW3 */ /Archived \(\d+\)$/, 'and the chip follows: ' + undone.chip);
  assert.equal(undone.undoHidden, true, 'and the undo chip is spent');
  assert.deepEqual(errors, []);
  console.log('PASS undo puts the shelf back exactly as it was');
}).catch(error => { console.error(error); process.exitCode = 1; });
