// Round 11329: a refused shift says it could not save, and the moments stay where they were.
//
// Measured with vp-marks.v1 refusing every write: "Moments +5s" says "Moments moved 5s later" and the list shows 0:10 while
// the store still holds 0:05 - a save whose answer was never read, the shape round 10413 closed on the restore path. The shift
// reads its save now: on a refusal the times go back, the list repaints, and the card says the app's own refusal sentence.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000001: [{ t: 5, name: 'intro' }] }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1600);
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-marks.v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
  });
  await p.evaluate(() => { const b = document.getElementById('markShiftFwdBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const store = await p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  assert.ok(/Could not save/.test(toast), 'the card says the save was refused: ' + JSON.stringify(toast));
  assert.ok(!/Moments moved/.test(toast), 'and does not claim the moments moved: ' + JSON.stringify(toast));
  assert.ok(store.indexOf('"t":5') >= 0, 'the store still holds the original time: ' + JSON.stringify(store));
  assert.ok(!(await p.evaluate(() => !!document.querySelector('.vp-undo'))), 'and no Undo is offered for a move that did not happen');
  assert.deepEqual(errors, []);
  console.log('PASS a refused shift says it could not save');
}).catch(e => { console.error(e); process.exitCode = 1; });
