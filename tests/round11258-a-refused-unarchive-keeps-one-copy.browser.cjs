// Round 11258: the unarchive path takes the row out of the shelf in memory, writes the archive store, and then pushes the
// video into Watch later. When the archive write is refused the row still sits in the store, and the video also lands in
// Watch later - so the next load shows one parked video in two lists, and the person was told nothing because the
// "Back in Watch later" line only fires when both writes succeed.
// Observable: with the archive write refused, the row stays on the shelf, the store still holds it, Watch later does not
// gain a copy, and the line says the video is still in the archive.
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
  const unarchived = await p.evaluate(() => {
    const row = document.querySelectorAll('#archList388 .lib-item')[0];
    const b = row && Array.from(row.querySelectorAll('button')).find(x => /^Unarchive/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(unarchived, 'the shelf row carries its unarchive control');
  /* Round 17234 (lane w27) repair: this read the toast once, 1700 ms after the press, so a loaded box that wrote the line
     later made the guard red on an app that was right. It now waits for that line, up to 4 s, and the assertions below are
     unchanged. */
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /still in the archive/i.test(t.textContent || '');
  },null,  { timeout: 4000 }).catch(() => {});
  const out = await p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    store: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).length,
    later: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map(x => x.id),
    chip: (document.getElementById('laterArchBtn388') || {}).textContent || '',
    rows: Array.from(document.querySelectorAll('#archList388 .lib-item')).length
  }));
  assert.equal(out.store, 2, 'the store still holds both parked videos: ' + out.store);
  assert.equal(out.rows, 2, 'and the shelf still lists both: ' + out.rows);
  assert.deepEqual(out.later, [], 'and no copy landed in Watch later: ' + JSON.stringify(out.later));
  assert.match(out.chip, /\(2\)/, 'and the chip counts both: ' + out.chip);
  assert.match(out.toast, /still in the archive/i, 'and the line says the video is still parked: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS a refused unarchive leaves one copy, in the archive');
}).catch(error => { console.error(error); process.exitCode = 1; });
