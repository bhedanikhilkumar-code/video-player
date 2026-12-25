// Round 11299: the Clear moments undo keeps a moment another tab saved after the clear.
//
// Measured: with one moment on the open video, Clear moments empties the list and offers Undo; another tab then saves a
// moment for the same video and this tab shows it; pressing Undo writes the cleared snapshot over the list, so the other
// tab's moment is gone from the store while the toast says "Moments restored". The undo now puts back only the moments that
// are not there, so both survive and the sentence stays true.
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
  await p.waitForTimeout(1300);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1600);
  const store = () => p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  const list = () => p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');

  await p.evaluate(() => { const b = document.getElementById('markClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(1300);
  assert.equal(await store(), '{}', 'Clear moments empties the store');

  await p.evaluate(() => {
    const v = JSON.stringify({ vid00000001: [{ t: 40, name: 'from the other tab' }] });
    localStorage.setItem('vp-marks.v1', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-marks.v1', newValue: v }));
  });
  await p.waitForTimeout(1300);
  assert.ok((await list()).indexOf('from the other tab') >= 0, 'this tab shows the moment the other tab saved');

  await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(1500);
  const after = await store();
  assert.ok(after.indexOf('from the other tab') >= 0, 'the other tab\'s moment survives the Undo: ' + JSON.stringify(after));
  assert.ok(after.indexOf('intro') >= 0, 'and the cleared moment comes back too: ' + JSON.stringify(after));
  const shown = await list();
  assert.ok(shown.indexOf('from the other tab') >= 0 && shown.indexOf('intro') >= 0, 'both are in the list: ' + JSON.stringify(shown));
  assert.deepEqual(errors, []);
  console.log('PASS the Clear moments undo keeps another tab\'s moment');
}).catch(e => { console.error(e); process.exitCode = 1; });
