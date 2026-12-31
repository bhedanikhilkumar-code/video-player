// Round 11283: a backup carrying parked videos, imported into a cleared device with the archive store's write refused,
// answered "Nothing new was added to your lists - this library already held every row in that file." The library held
// nothing - the device refused the write - so the sentence describes a condition the code never checked: every counter
// was zero and the ledger was empty, and round 10111's sentence treats an empty ledger as proof that the file matched.
// Observable: the line says the parked videos could not be stored, and never claims the library already held them.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([
      { id: 'ark00000001', title: 'Parked one', archTs: 1700000000000 },
      { id: 'ark00000002', title: 'Parked two', archTs: 1700000000001 }]));
  });
  await boot();
  await p.waitForTimeout(900);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const inFile = (bk.settings && Array.isArray(bk.settings['vp-archive388.v1'])) ? bk.settings['vp-archive388.v1'].length : 0;
  assert.equal(inFile, 2, 'the file carries the two parked videos: ' + inFile);
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-archive388.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer(); dt.items.add(new File([text], 'b.json', { type: 'application/json' }));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(bk));
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const b = bg && Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(2500);
  const out = await p.evaluate(() => ({
    msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    arch: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).length
  }));
  assert.equal(out.arch, 0, 'the device really refused the parked videos: ' + out.arch);
  assert.doesNotMatch(out.msg, /already held every row in that file/, 'the line does not claim the library already held them: ' + out.msg);
  assert.match(out.msg, /parked videos/i, 'it says what could not be stored: ' + out.msg);
  assert.match(out.msg, /refused|could not/i, 'and why: ' + out.msg);
  assert.deepEqual(errors, []);
  console.log('PASS a refused archive import does not say the library already held it');
}).catch(error => { console.error(error); process.exitCode = 1; });
