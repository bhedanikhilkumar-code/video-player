// Round 11301: three import writes still dropped their answer - the ratings, the download history and the practice loops.
// A cleared device that refused one of them counted nothing, so the ledger was empty and round 10111's sentence read that
// as proof the library already held the file. Observable: the line never says the library already held the rows, and it
// says the saved settings could not be stored.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const KEY = 'vp-lploops.v1';
  await p.evaluate((key) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem(key, JSON.stringify({ 'clip.mp4': { a: 10, b: 20 } }));
  }, KEY);
  await boot();
  await p.waitForTimeout(900);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  assert.ok(bk.settings && bk.settings[KEY] && bk.settings[KEY]['clip.mp4'], 'the file carries the practice loop row');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  await p.evaluate((key) => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  }, KEY);
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer(); dt.items.add(new File([text], 'b.json', { type: 'application/json' }));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(bk));
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const b = bg && Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(2500);
  const out = await p.evaluate((key) => ({
    msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    held: localStorage.getItem(key)
  }), KEY);
  assert.equal(out.held, null, 'the device really refused the practice loops: ' + String(out.held));
  assert.doesNotMatch(out.msg, /already held every row in that file/, 'the line does not claim the library already held them: ' + out.msg);
  assert.match(out.msg, /refused|could not store/i, 'it says the saved settings could not be stored: ' + out.msg);
  assert.deepEqual(errors, []);
  console.log('PASS a refused practice-loop import is not called already held');
}).catch(error => { console.error(error); process.exitCode = 1; });
