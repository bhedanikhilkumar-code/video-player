// Round 10076: the notes file and the moments file carry every row the card holds, in the card's order.
//
// The copy/export seam's extra question is what a file leaves out, because a file is read later. Measured with forty-five
// notes and two moments: both files carry everything, nothing is cut, and the moments are in time order the way the card
// lists them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const notes = {};
    for (let i = 0; i < 45; i++) notes['vid' + String(i).padStart(8, '0')] = 'note number ' + i;
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify(notes));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000001: [{ t: 30, name: 'chorus' }, { t: 5, name: 'intro' }] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const grab = (id) => p.evaluate(async (btnId) => {
    window.__blob = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.__blob = b; return 'blob:x'; };
    const b = document.getElementById(btnId);
    if (b) b.click();
    await new Promise(r => setTimeout(r, 700));
    URL.createObjectURL = orig;
    return window.__blob ? await window.__blob.text() : 'NO BLOB';
  }, id);

  const notesFile = await grab('noteTxtBtn');
  assert.ok(notesFile !== 'NO BLOB', 'the notes file was written');
  assert.ok(notesFile.indexOf('note number 0') >= 0 && notesFile.indexOf('note number 44') >= 0, 'the notes file carries the first and the last note: ' + JSON.stringify(notesFile.slice(0, 80)));
  const noteRows = (notesFile.match(/note number /g) || []).length;
  assert.equal(noteRows, 45, 'every one of the forty-five notes is in the file: ' + noteRows);

  const marksFile = await grab('markTxtBtn');
  assert.ok(marksFile !== 'NO BLOB', 'the moments file was written');
  assert.ok(marksFile.indexOf('0:05 intro') >= 0 && marksFile.indexOf('0:30 chorus') >= 0, 'both moments are in the file: ' + JSON.stringify(marksFile));
  assert.ok(marksFile.indexOf('0:05 intro') < marksFile.indexOf('0:30 chorus'), 'the moments file is in time order, as the card lists them: ' + JSON.stringify(marksFile));

  assert.deepEqual(errors, []);
  console.log('PASS the note and moment files carry every row');
}).catch(e => { console.error(e); process.exitCode = 1; });
