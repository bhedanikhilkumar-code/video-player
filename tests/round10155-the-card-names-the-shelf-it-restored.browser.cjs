// Round 10155: the import's result card names every list it brought back - queue, favourites, Watch later, playlists,
// history - and the archived shelf was the one list it counted and then hid: the clause was added to the ledger with
// matters=false, so a person restoring a backup that gained parked rows read "One more kind of saved data restored."
// Round 8253's own comment says the shelf is named "in the same words and from the same count" as the others; Watch
// later's line is shown, so this one is too now.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  const run = async (fileRows) => {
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
    const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    await p.evaluate(() => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
      localStorage.setItem('vp-archive388.v1', JSON.stringify([]));
      localStorage.removeItem('vp-lastrestore.v1');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2000);
    await p.evaluate((text) => {
      const input = document.getElementById('libImportFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, JSON.stringify(file));
    await p.waitForTimeout(700);
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
    // Round (w6): the card's line blanks for a moment while it repaints (measured at 390x844: empty at 1800 ms,
    // the sentence back by 2600), so one read at a fixed time caught the blank and this guard called a correct card
    // wrong. It waits for the sentence it is about to assert instead.
    await p.waitForFunction(() => /Archive restored/.test(((document.getElementById('libBackupMsg') || {}).textContent) || ''), null, { timeout: 15000 });
    await p.waitForTimeout(150);
    return p.evaluate(() => ({
      msg: (document.getElementById('libBackupMsg') || {}).textContent.trim(),
      titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
      restore: localStorage.getItem('vp-lastrestore.v1')
    }));
  };
  await boot();
  await p.waitForTimeout(800);
  const one = await run(parked(1, 'fileprk'));
  assert.deepEqual(one.titles, ['fileprk 0'], 'the parked row lands: ' + JSON.stringify(one.titles));
  assert.match(one.msg, /Archive restored: 1\./, 'and the card names the shelf and the count: ' + one.msg);
  assert.doesNotMatch(one.msg, /One more kind of saved data restored/, 'instead of hiding it behind "One more kind": ' + one.msg);
  assert.match(one.restore || '', /Archive restored: 1\./, 'and the ledger the next load reads says the same: ' + String(one.restore).slice(0, 160));
  const three = await run(parked(3, 'fileprk'));
  assert.match(three.msg, /Archive restored: 3\./, 'three rows read as three: ' + three.msg);
  assert.deepEqual(errors, []);
  console.log('PASS the card names the shelf it restored');
}).catch(error => { console.error(error); process.exitCode = 1; });
