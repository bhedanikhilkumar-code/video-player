// Run: node tests/round14604-a-refused-import-keeps-the-rows-already-on-the-device.browser.cjs
// Round 14604 (w12): a restore the device refuses leaves the rows that were already there alone.
//
// Round 10413 proves a refused import does not COUNT rows it did not keep, and 14028 proves it says the browser refused
// the save. Neither seeds anything on the device first, so neither can see the other half: the rollback has to put back the
// rows the device already held, not an empty map. Measured with every one of the four stores refusing the write and the
// rollback aimed at {} instead of the pre-import snapshot: the person's own moment, note, lyric and sync line disappeared
// from the screen while the import line stayed silent - all four guards stayed green over it.
const assert = require('node:assert/strict');
/* Round 17357 (w3-storage): this counted the \u25B6 glyph in the list's text, and the row stopped carrying that glyph
   (measured: the list reads " 0:05 \u00b7 intro\ud83d\udd17 0:40 \u00b7 chorus\ud83d\udd17"), so the guard went red on the base with the two
   moments sitting right there. It counts the list's own rows in the page instead, which is what the sentence meant. */
const rows = (s) => (String(s).match(/\u25B6/g) || []).length;
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const read = () => p.evaluate(() => ({
    marks: localStorage.getItem('vp-marks.v1'),
    notes: localStorage.getItem('vp-notes.v1'),
    lyrics: localStorage.getItem('vp-lyrics.v1'),
    sync: localStorage.getItem('vp-lyr-sync.v1'),
    list: (document.getElementById('markList') || {}).textContent || '',
    rowsDom: (function () { const m = document.getElementById('markList'); return m ? [...m.children].filter((c) => !c.classList.contains('mark-x')).length : 0; })(),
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
  assert.equal(before.rowsDom, 2, 'the two moments on the device are on the list before the import: ' + JSON.stringify(before.list));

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
  /* Round 17357 (w3-storage): the import asks first and this never answered it, so nothing was imported and the guard read
     the empty line as the app not saying the save was refused. The press is asserted, and the line is polled. */
  await p.waitForSelector('#vpAskBg button', { timeout: 10000 }).catch(() => {});
  const answered = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Import');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(answered, 'the import confirm was on screen to press');
  let after = await read();
  for (let i = 0; i < 40; i++) {
    after = await read();
    if (after.msg && after.msg.length) break;
    await p.waitForTimeout(250);
  }

  assert.equal(after.marks, before.marks, 'the moments on the device are exactly the rows they were, in the same order: ' + JSON.stringify(after.marks));
  assert.equal(after.notes, before.notes, 'the notes on the device are exactly the rows they were: ' + JSON.stringify(after.notes));
  assert.equal(after.lyrics, before.lyrics, 'the lyrics on the device are exactly the rows they were: ' + JSON.stringify(after.lyrics));
  assert.equal(after.sync, before.sync, 'the sync lines on the device are exactly the rows they were: ' + JSON.stringify(after.sync));

  assert.equal(after.rowsDom, 2, 'the list still shows the two moments the device holds: ' + JSON.stringify(after.list));
  assert.ok(after.list.indexOf('intro') >= 0 && after.list.indexOf('chorus') >= 0, 'and they are the person\'s own: ' + JSON.stringify(after.list));
  assert.ok(/refused the save/i.test(after.msg), 'the import says the browser refused the save: ' + JSON.stringify(after.msg.slice(0, 220)));
  ['Moments restored', 'Notes restored', 'Lyrics restored', 'Lyrics sync restored'].forEach((line) => {
    assert.ok(after.msg.indexOf(line) < 0, 'and it does not count a refused store as restored ("' + line + '"): ' + JSON.stringify(after.msg.slice(0, 220)));
  });


  /* Round 17357 (w3-storage): the other half, measured and pinned - with the writes allowed the line counts what the import
     added and gives the total beside it. Device holding one lyric, the file bringing one for another video: the store
     ends with both and the line reads "Lyrics: 2 videos on this device, 1 of them from the backup." */
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForSelector('#vpAskBg button', { timeout: 10000 }).catch(() => {});
  const answered2 = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Import');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(answered2, 'the second import confirm was on screen to press');
  let allowed = await read();
  for (let i = 0; i < 40; i++) {
    allowed = await read();
    if (/Lyrics/.test(allowed.msg || '')) break;
    await p.waitForTimeout(250);
  }
  assert.match(allowed.msg || '', /Lyrics: 2 videos on this device, 1 of them from the backup\./, 'with the writes allowed the line counts what the import added, beside the total: ' + JSON.stringify(allowed.msg));
  assert.equal(allowed.lyrics, '{"dQw4w9WgXcQ":"my own lyric line","vid00000009":"file lyric"}', 'and the store holds both lyrics: ' + JSON.stringify(allowed.lyrics));
  assert.deepEqual(errors, []);
  console.log('PASS a refused import leaves the rows already on the device exactly as they were');
}).catch((e) => { console.error('Round 14604: FAIL - ' + (e && e.message || e)); process.exit(1); });
