// Round 10419: the Clear lyrics undo does not put the old words back over words another tab wrote after the clear.
//
// Measured: Clear lyrics empties the box and the store and offers Undo; another tab then writes new words for the same
// video and this tab shows them; pressing Undo puts the old words back over them, and the other tab's write is gone from
// the store with nothing said. The undo restores only when the store still holds nothing for that video, and says so in
// the app's own words when it does not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ vid00000001: 'old line one\nold line two' }));
  });
  await boot();
  await p.waitForTimeout(1300);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1600);
  const store = () => p.evaluate(() => localStorage.getItem('vp-lyrics.v1'));
  const box = () => p.evaluate(() => (document.getElementById('lyricsBox') || {}).value);
  const toastText = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent : ''; });

  await p.evaluate(() => { const b = document.getElementById('lyricsClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  assert.equal(await box(), '', 'Clear lyrics empties the box');

  // another tab writes newer words for the same video while this tab still holds the Undo
  await p.evaluate(() => {
    const v = JSON.stringify({ vid00000001: 'new words from the other tab' });
    localStorage.setItem('vp-lyrics.v1', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-lyrics.v1', newValue: v }));
  });
  await p.waitForTimeout(1200);
  assert.equal(await box(), 'new words from the other tab', 'this tab shows what the other tab wrote');

  await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(1400);
  const after = await store();
  assert.ok(after.indexOf('new words from the other tab') >= 0, 'the other tab\'s newer words survive the Undo: ' + JSON.stringify(after));
  assert.ok(after.indexOf('old line one') < 0, 'the old words are not put back over them: ' + JSON.stringify(after));
  assert.ok(/another tab/.test(await toastText()), 'the card says why at its own line: ' + JSON.stringify(await toastText()));
  assert.deepEqual(errors, []);
  console.log('PASS the undo does not overwrite another tab\'s lyrics');
}).catch(e => { console.error(e); process.exitCode = 1; });
