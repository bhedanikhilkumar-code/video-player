// Round 10408: undoing an import keeps a note saved after the import.
//
// The third reader of vp-notes.v1 - the import/restore path - and the promise its chip makes: "Put back what the last import
// changed and keep what was saved since" (round 9915). Measured with a note the store has lost, so the import has something to
// restore: delete the note, import a backup that holds it (the store gets it back and the chip appears), type a new note for
// the same video, then press the chip. The import's note goes and the note typed after it stays, and the app says so in its
// own words.
//
// Round 14618 (w12): the guard above could not tell the pair's two halves apart. The import's undo record is a pair - the
// state before the import and the state right after it - and the undo leaves a store alone when something was written there
// after the import. With one note in one video the note typed after the import overwrites the imported one, so the record
// read the same whether the pair's second half was the state after the import or the state before it: aiming it at the
// pre-import state left this guard green. A second store the import fills - a moment for another video - that nobody writes
// to afterwards is what tells the two apart: it has to go back to what it was, because nothing was written there since.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }, { id: 'vid00000002', title: 'vid two' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ vid00000001: 'alpha note' }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000002: [{ t: 7, name: 'beta moment' }] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  const openRow = async (i) => {
    await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
    await p.evaluate((idx) => { const r = document.querySelectorAll('#queueList .lib-open'); if (r[idx]) r[idx].click(); }, i);
    await p.waitForTimeout(1300);
  };
  const state = () => p.evaluate(() => ({
    store: localStorage.getItem('vp-notes.v1') || '',
    marks: localStorage.getItem('vp-marks.v1') || '',
    undoHidden: (document.getElementById('libUndoImport') || {}).hidden,
    msg: (document.getElementById('libBackupMsg') || {}).textContent.replace(/\s+/g, ' '),
    boxDisabled: (document.getElementById('noteBox') || {}).disabled
  }));
  await openRow(0);
  // the backup the app writes itself, taken while the note is there
  const backupText = await p.evaluate(async () => {
    let cap = null;
    if (navigator.clipboard) navigator.clipboard.writeText = (t) => { cap = t; return Promise.resolve(); };
    document.getElementById('libCopyBackup').click();
    await new Promise((r) => setTimeout(r, 900));
    return cap;
  });
  assert.ok(backupText && backupText.length > 100, 'the app wrote a backup to copy');

  // delete the note, so the backup holds something the store has lost
  await p.evaluate(() => { const b = document.getElementById('noteBox'); b.value = ''; b.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(1400);
  assert.ok((await state()).store.indexOf('alpha note') < 0, 'the note is gone before the import: ' + JSON.stringify((await state()).store));
  await openRow(1);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#markList button')).find((x) => x.textContent.trim() === '\u2715'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  assert.ok((await state()).marks.indexOf('beta moment') < 0, 'the second video\'s moment is gone too: ' + JSON.stringify((await state()).marks));

  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
  await p.waitForTimeout(2500);
  const imported = await state();
  assert.ok(imported.store.indexOf('alpha note') >= 0, 'the import put the note back: ' + JSON.stringify(imported.store.slice(0, 80)));
  assert.equal(imported.undoHidden, false, 'the undo chip is offered after an import: ' + JSON.stringify(imported.msg.slice(0, 90)));
  assert.ok(imported.marks.indexOf('beta moment') >= 0, 'the import put the second video\'s moment back too: ' + JSON.stringify(imported.marks.slice(0, 140)));

  // a note saved after the import
  await openRow(0);
  await p.evaluate(() => { const b = document.getElementById('noteBox'); if (!b.disabled) { b.value = 'newer note'; b.dispatchEvent(new Event('input')); } });
  await p.waitForTimeout(1500);
  assert.ok((await state()).store.indexOf('newer note') >= 0, 'the note typed after the import is saved: ' + JSON.stringify((await state()).store.slice(0, 80)));

  await p.evaluate(() => { const b = document.getElementById('libUndoImport'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2000);
  const undone = await state();
  assert.ok(undone.store.indexOf('newer note') >= 0, 'the note saved after the import is kept by the undo: ' + JSON.stringify(undone.store.slice(0, 80)));
  assert.ok(undone.store.indexOf('alpha note') < 0, 'the import it undid is gone: ' + JSON.stringify(undone.store.slice(0, 80)));
  assert.ok(undone.msg.indexOf('saved after it was kept') >= 0, 'the app says what it kept, in its own words: ' + JSON.stringify(undone.msg.slice(0, 110)));
  // round 14618: nothing was written to the second video's note after the import, so the undo must put that store back the
  // way the import found it - the imported note goes. This is the assertion the pair's second half is needed for.
  // the moment store was not written after the import, so the undo must put it back the way the import found it
  assert.ok(undone.marks.indexOf('beta moment') < 0, 'the imported moment nobody touched since is undone: ' + JSON.stringify(undone.marks.slice(0, 160)));

  assert.deepEqual(errors, []);
  console.log('PASS the import undo keeps a note saved after it and undoes the imported rows nobody touched');
}).catch(e => { console.error(e); process.exitCode = 1; });
