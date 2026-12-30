// Round 11355: the Clear note undo does not put the old note back over a note another tab wrote.
//
// Measured: a video holding "old words"; Clear note empties the box and the store and offers Undo; another tab writes "new
// words from the other tab" and this tab shows them; pressing Undo puts "old words" back over them and the other tab's note is
// gone from the store with nothing said. The undo reads the store now and declines when it holds a note.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ vid00000001: 'old words' }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1600);
  const store = () => p.evaluate(() => localStorage.getItem('vp-notes.v1') || '');
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');

  await p.evaluate(() => { const b = document.getElementById('noteClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(1300);
  assert.equal(await store(), '{}', 'Clear note empties the store');

  await p.evaluate(() => {
    const v = JSON.stringify({ vid00000001: 'new words from the other tab' });
    localStorage.setItem('vp-notes.v1', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-notes.v1', newValue: v }));
  });
  await p.waitForTimeout(1300);

  await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(1500);
  const after = await store();
  assert.ok(after.indexOf('new words from the other tab') >= 0, 'the other tab\'s note survives the Undo: ' + JSON.stringify(after));
  assert.ok(after.indexOf('old words') < 0, 'the old note is not put back over it: ' + JSON.stringify(after));
  assert.ok(/another tab/.test(await toast()), 'the card says why: ' + JSON.stringify(await toast()));
  assert.deepEqual(errors, []);
  console.log('PASS the clear-note undo does not overwrite another tab');
}).catch(e => { console.error(e); process.exitCode = 1; });
