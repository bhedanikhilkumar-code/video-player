// Round 10161: the preview and the result card are the two places a person reads what a backup did, and since round 10158
// both of them count the archived shelf. They have to agree, or the dialog promises one number and the card reports
// another. This pins the pair on the same import: the preview's "Archived +N", the card's "Archive restored: N.", and the
// rows actually on the shelf, including the case where the device already holds one of the file's parked rows.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  let baseFile = null;
  const run = async (deviceRows, fileRows) => {
    if (!baseFile) {
      await p.evaluate((rows) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
        localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
      }, fileRows);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(2000);
      const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
      baseFile = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    }
    const file = JSON.parse(JSON.stringify(baseFile));
    file.settings['vp-archive388.v1'] = fileRows;
    await p.evaluate((rows) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
      localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
      localStorage.removeItem('vp-lastrestore.v1');
    }, deviceRows);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2000);
    await p.evaluate((text) => {
      const input = document.getElementById('libImportFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, JSON.stringify(file));
    await p.waitForTimeout(800);
    const preview = await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); return bg ? (bg.textContent || '').trim().slice(0, 300) : null; });
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
    await p.waitForTimeout(2800);
    const after = await p.evaluate(() => ({
      msg: (document.getElementById('libBackupMsg') || {}).textContent.trim(),
      titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
      chip: document.getElementById('laterArchBtn388').textContent.trim()
    }));
    return { preview, after };
  };
  await boot();
  await p.waitForTimeout(800);
  const fresh = await run([], parked(3, 'fileprk'));
  assert.match(fresh.preview || '', /Archived \+3/, 'the preview counts three parked rows: ' + String(fresh.preview).slice(0, 160));
  assert.match(fresh.after.msg, /Archive restored: 3\./, 'and the card reports the same three: ' + fresh.after.msg);
  assert.equal(fresh.after.titles.length, 3, 'and the shelf holds three: ' + JSON.stringify(fresh.after.titles));
  assert.match(String(fresh.after.chip).trim(), /* iconPassW3 */ /Archived \(\d+\)$/, 'the chip agrees: ' + fresh.after.chip);
  const overlapping = await run(parked(1, 'fileprk'), parked(3, 'fileprk'));
  assert.match(overlapping.preview || '', /Archived \+2/, 'a row the device already holds is not promised again: ' + String(overlapping.preview).slice(0, 160));
  assert.match(overlapping.after.msg, /Archive restored: 2\./, 'and the card counts only the two that landed: ' + overlapping.after.msg);
  assert.equal(overlapping.after.titles.length, 3, 'the shelf holds the three distinct rows: ' + JSON.stringify(overlapping.after.titles));
  assert.deepEqual(errors, []);
  console.log('PASS the preview count and the card agree with the shelf');
}).catch(error => { console.error(error); process.exitCode = 1; });
