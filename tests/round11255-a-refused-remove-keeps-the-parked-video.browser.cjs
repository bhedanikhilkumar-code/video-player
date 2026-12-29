// Round 11255: "Remove from the archive for good" takes the row out of the shelf in memory and then writes the store. When
// the browser refuses that write, the row was never put back: the shelf and its chip showed one parked video fewer, the
// toast said the save failed, and the store still held both. The dangerous half is the next save - any later archive
// write persists the in-memory copy, so a video the person was told could not be removed is destroyed for good by the
// next archive action.
// Observable: with the archive write refused, the row stays on the shelf, the chip still counts it, the store still holds
// it, and the line says the removal did not happen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([
      { id: 'devpark0001', title: 'Parked one', archTs: 1700000000000 },
      { id: 'devpark0002', title: 'Parked two', archTs: 1700000000001 }
    ]));
  });
  await boot();
  await p.waitForTimeout(900);
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-archive388.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  const removed = await p.evaluate(() => {
    const row = document.querySelectorAll('#archList388 .lib-item')[0];
    const b = row && Array.from(row.querySelectorAll('button')).find(x => /Remove from the archive/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(removed, 'the shelf row carries its remove control');
  await p.waitForTimeout(1700);
  const out = await p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    store: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).length,
    chip: (document.getElementById('laterArchBtn388') || {}).textContent || '',
    rows: Array.from(document.querySelectorAll('#archList388 .lib-item')).map(r => (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24))
  }));
  assert.equal(out.store, 2, 'the store still holds both parked videos: ' + out.store);
  assert.match(out.chip, /\(2\)/, 'and the chip counts both: ' + out.chip);
  assert.equal(out.rows.length, 2, 'and the shelf still lists both: ' + JSON.stringify(out.rows));
  assert.match(out.toast, /still in the archive/i, 'and the line says the removal did not happen: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS a refused remove keeps the parked video on the shelf');
}).catch(error => { console.error(error); process.exitCode = 1; });
