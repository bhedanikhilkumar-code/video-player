// Round 10153: every list in a backup merges into what the device already holds - queue, favourites, Watch later,
// history, playlists - except the Archived shelf, which rides the raw-key path and was replaced. Importing a backup onto
// a device that had parked videos of its own took them with it and said nothing: the shelf ended up holding only the
// file's rows. Measured on the tip before the fix: three parked rows on the device, one in the file, and after the import
// the shelf held one and the result line said "One more kind of saved data restored."
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  let baseFile = null;
  const importFile = async (deviceRows, fileRows) => {
    // one export, taken once: each case only swaps the shelf block the file carries
    if (!baseFile) {
      await p.evaluate(() => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
        localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'fileprk0000', title: 'fileprk 0', archTs: 1700000000000 }]));
      });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(2000);
      const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
      baseFile = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    }
    const file = JSON.parse(JSON.stringify(baseFile));
    file.settings['vp-archive388.v1'] = fileRows;
    // the device this backup arrives on: its own parked rows, then the file
    await p.evaluate((rows) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
      localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
      localStorage.removeItem('vp-lastrestore.v1');
    }, deviceRows);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2000);
    const before = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title));
    await p.evaluate((text) => {
      const input = document.getElementById('libImportFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, JSON.stringify(file));
    await p.waitForTimeout(700);
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
    await p.waitForTimeout(2600);
    const after = await p.evaluate(() => ({
      titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
      chip: document.getElementById('laterArchBtn388').textContent.trim(),
      msg: (document.getElementById('libBackupMsg') || {}).textContent.trim()
    }));
    return { before, after };
  };
  await boot();
  await p.waitForTimeout(900);
  // a device with three parked videos of its own imports a backup carrying one
  const merged = await importFile(parked(3, 'devpark'), parked(1, 'fileprk'));
  assert.deepEqual(merged.before, ['devpark 0', 'devpark 1', 'devpark 2'], 'the device starts with its own three parked rows: ' + JSON.stringify(merged.before));
  assert.equal(merged.after.titles.length, 4, 'the import adds the file row to the three already parked: ' + JSON.stringify(merged.after.titles));
  for (const t of ['devpark 0', 'devpark 1', 'devpark 2', 'fileprk 0']) assert.ok(merged.after.titles.includes(t), 'the shelf keeps ' + t + ': ' + JSON.stringify(merged.after.titles));
  assert.match(String(merged.after.chip).trim(), /* iconPassW3 */ /Archived \(\d+\)$/, 'and the chip counts all four: ' + merged.after.chip);
  assert.doesNotMatch(merged.after.msg, /left out/i, 'nothing was left out, so nothing is said about it: ' + merged.after.msg);
  // the cap still holds, and the count covers both the file and the device
  const capped = await importFile(parked(3, 'devpark'), parked(250, 'fileprk'));
  assert.equal(capped.after.titles.length, 200, 'the shelf still keeps 200: ' + capped.after.titles.length);
  assert.match(capped.after.msg, /\b53\b/, 'and the line names the 53 rows that did not fit, from both sides: ' + capped.after.msg);
  // one row over the cap reads as one row, not "1 rows"
  const single = await importFile([], parked(201, 'fileprk'));
  assert.equal(single.after.titles.length, 200, 'one row over the cap keeps 200: ' + single.after.titles.length);
  assert.match(single.after.msg, /one parked row was left out/i, 'and reads as one row, not "1 rows": ' + single.after.msg);
  assert.deepEqual(errors, []);
  console.log('PASS an import merges the shelf and says what did not fit');
}).catch(error => { console.error(error); process.exitCode = 1; });
