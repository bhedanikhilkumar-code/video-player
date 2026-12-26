// Run: node tests/round14604-a-refused-import-keeps-the-rows-already-on-the-device.browser.cjs
// Round 14604 (w12): a restore the device refuses leaves the rows that were already there alone.
//
// Round 10413 proves a refused import does not COUNT rows it did not keep, and 14028 proves it says the browser refused
// the save. Neither seeds anything on the device first, so neither can see the other half: the rollback has to put back the
// rows the device already held, not an empty map. Measured with every one of the four stores refusing the write and the
// rollback aimed at {} instead of the pre-import snapshot: the person's own moment, note, lyric and sync line disappeared
// from the screen while the import line stayed silent - all four guards stayed green over it.
const assert = require('node:assert/strict');
const rows = (s) => (String(s).match(/\u25B6/g) || []).length;
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const read = () => p.evaluate(() => ({
    marks: localStorage.getItem('vp-marks.v1'),
    notes: localStorage.getItem('vp-notes.v1'),
    lyrics: localStorage.getItem('vp-lyrics.v1'),
    sync: localStorage.getItem('vp-lyr-sync.v1'),
    list: (document.getElementById('markList') || {}).textContent || '',
    msg: (document.getElementById('libBackupMsg') || {}).textContent || ''
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, name: 'intro' }, { t: 40, name: 'chorus' }] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'my own note' }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: 'my own lyric line' }));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ dQw4w9WgXcQ: [1.5, 2.5] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(800);
  const before = await read();
  assert.equal(rows(before.list), 2, 'the two moments on the device are on the list before the import: ' + JSON.stringify(before.list));

  // every one of the four stores refuses the write, so the import's own save cannot land
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (['vp-marks.v1', 'vp-notes.v1', 'vp-lyrics.v1', 'vp-lyr-sync.v1'].indexOf(String(k)) >= 0) {
        const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
      }
      return real.call(this, k, v);
    };
  });
  const backup = {
    app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [],
    moments: { vid00000009: [{ t: 12, name: 'file moment' }] },
    notes: { vid00000009: 'file note' },
    lyrics: { vid00000009: 'file lyric' },
    lyricSync: { vid00000009: [0.5, 1.5] }
  };
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForTimeout(2600);
  const after = await read();

  assert.equal(after.marks, before.marks, 'the moments on the device are exactly the rows they were, in the same order: ' + JSON.stringify(after.marks));
  assert.equal(after.notes, before.notes, 'the notes on the device are exactly the rows they were: ' + JSON.stringify(after.notes));
  assert.equal(after.lyrics, before.lyrics, 'the lyrics on the device are exactly the rows they were: ' + JSON.stringify(after.lyrics));
  assert.equal(after.sync, before.sync, 'the sync lines on the device are exactly the rows they were: ' + JSON.stringify(after.sync));

  assert.equal(rows(after.list), 2, 'the list still shows the two moments the device holds: ' + JSON.stringify(after.list));
  assert.ok(after.list.indexOf('intro') >= 0 && after.list.indexOf('chorus') >= 0, 'and they are the person\'s own: ' + JSON.stringify(after.list));
  assert.ok(/refused the save/i.test(after.msg), 'the import says the browser refused the save: ' + JSON.stringify(after.msg.slice(0, 220)));
  ['Moments restored', 'Notes restored', 'Lyrics restored', 'Lyrics sync restored'].forEach((line) => {
    assert.ok(after.msg.indexOf(line) < 0, 'and it does not count a refused store as restored ("' + line + '"): ' + JSON.stringify(after.msg.slice(0, 220)));
  });

  assert.deepEqual(errors, []);
  console.log('PASS a refused import leaves the rows already on the device exactly as they were');
}).catch((e) => { console.error('Round 14604: FAIL - ' + (e && e.message || e)); process.exit(1); });
