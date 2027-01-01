// Round 11261: unarchive wrote the archive store first and Watch later second. When the Watch later write is refused, the
// row is already gone from the archive and never lands in the list - so the parked video exists nowhere on the device, and
// the only line is the store's generic refusal. Round 11258 fixed the other order; this is the order that loses the video.
// Observable: with the Watch later write refused, the archive store still holds both parked videos and the line says the
// video is still in the archive.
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
      if (k === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  const un = await p.evaluate(() => {
    const row = document.querySelectorAll('#archList388 .lib-item')[0];
    const b = row && Array.from(row.querySelectorAll('button')).find(x => /^Unarchive/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(un, 'the shelf row carries its unarchive control');
  /* Round 17235 (lane w27) repair: this read the toast once, 1700 ms after the press, so a loaded box that wrote the line
     later made the guard red on an app that was right. It now waits for that line, up to 4 s, and the assertions below are
     unchanged. */
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /still in the archive/i.test(t.textContent || '');
  },null,  { timeout: 4000 }).catch(() => {});
  const out = await p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    arch: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.id),
    later: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map(x => x.id),
    rows: Array.from(document.querySelectorAll('#archList388 .lib-item')).length
  }));
  assert.deepEqual(out.arch, ['devpark0001', 'devpark0002'], 'the archive store still holds both parked videos: ' + JSON.stringify(out.arch));
  assert.deepEqual(out.later, [], 'and nothing was written into Watch later: ' + JSON.stringify(out.later));
  assert.equal(out.rows, 2, 'and the shelf still lists both: ' + out.rows);
  assert.match(out.toast, /still in the archive/i, 'and the line says the video is still parked: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS a refused unarchive loses no video');
}).catch(error => { console.error(error); process.exitCode = 1; });
