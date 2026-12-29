// Round 10413: a restore that the device refuses does not print a count of rows it did not keep.
//
// Four blocks in the backup import add rows and then print how many came back - moments, notes, lyrics and lyrics sync - and
// each printed the count whether or not the save took. Measured with every one of those four stores refusing writes: the
// import said "Moments restored: 1." over a store that still held nothing, and the same for the other three. The channels
// lane closed five blocks of this shape; these are the four in this lane.
//
// The fix is the shape the channels lane used: keep the block's answer, and a refused write puts the map back the way it was
// and leaves the count at zero, so the line is never printed - the save's own storage warning is the only thing said.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  // a backup carrying all four kinds of rows, and every one of the four stores refusing the write
  const backup = {
    app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [],
    moments: { vid00000009: [{ t: 12, name: 'restored moment' }] },
    notes: { vid00000009: 'restored note' },
    lyrics: { vid00000009: 'restored lyric line' },
    lyricSync: { vid00000009: [0.5, 1.5] }
  };
  await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 120)); }).observe(t, { childList: true, subtree: true, characterData: true });
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (['vp-marks.v1', 'vp-notes.v1', 'vp-lyrics.v1', 'vp-lyr-sync.v1'].indexOf(String(k)) >= 0) {
        const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
      }
      return real.call(this, k, v);
    };
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  // // Round 15383 (w3-storage): the import asks before it writes, so the guard answers it.
  // Measured on the tip: without this the guard drove nothing at all - the import asks first ("This backup file would
  // add: ... Nothing changes until you confirm."), no store was touched, no line was written, and the only assertion
  // that noticed was the last one. The dialog's buttons carry no ids, so the Import one is matched by its text.
  await p.waitForTimeout(2200);
  const asked = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    return bg ? bg.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.match(asked, /Nothing changes until you confirm/i, 'the import asks before it writes (it said: ' + JSON.stringify(asked.slice(0, 120)) + ')');
  const answered = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#vpAskBg button')].filter((x) => /^\s*Import\s*$/i.test((x.textContent || '').trim()));
    if (!b.length) return false;
    b[b.length - 1].click();
    return true;
  });
  assert.equal(answered, true, 'the confirm offers an Import button to answer it');
  await p.waitForTimeout(3000);
  const after = await p.evaluate(() => ({
    msg: (document.getElementById('libBackupMsg') || {}).textContent.replace(/\s+/g, ' '),
    seen: window.__seen.slice(-6),
    marks: localStorage.getItem('vp-marks.v1'),
    notes: localStorage.getItem('vp-notes.v1'),
    lyrics: localStorage.getItem('vp-lyrics.v1'),
    sync: localStorage.getItem('vp-lyr-sync.v1')
  }));
  ['Moments restored', 'Notes restored', 'Lyrics restored', 'Lyrics sync restored'].forEach((line) => {
    assert.ok(after.msg.indexOf(line) < 0, 'the import does not claim "' + line + '" over a refused store: ' + JSON.stringify(after.msg.slice(0, 160)));
  });
  assert.ok(after.marks === null || after.marks === '{}' || after.marks === '[]', 'nothing was kept in the moments store: ' + JSON.stringify(after.marks));
  assert.ok(after.notes === null || after.notes === '{}', 'nothing was kept in the notes store: ' + JSON.stringify(after.notes));
  assert.ok(after.lyrics === null || after.lyrics === '{}', 'nothing was kept in the lyrics store: ' + JSON.stringify(after.lyrics));
  assert.ok(after.sync === null || after.sync === '{}', 'nothing was kept in the lyrics sync store: ' + JSON.stringify(after.sync));
  assert.ok(after.seen.some((s) => /storage|full|blocked/i.test(s)), 'the save storage warning is said instead: ' + JSON.stringify(after.seen));

  assert.deepEqual(errors, []);
  console.log('PASS a refused restore does not count the rows');
}).catch(e => { console.error(e); process.exitCode = 1; });
