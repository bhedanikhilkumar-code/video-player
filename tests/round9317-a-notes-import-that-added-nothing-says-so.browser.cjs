// Round 9317: a notes import that added nothing names the state instead of counting zero.
//
// Importing a notes file whose notes are all already here printed "Notes imported: 0" - a zero where a state
// belongs, and the count sat outside the translated sentence ("Notes imported: " + "0"), which is English word
// order. Nothing imported is a state now ("No notes were imported."), with the same reasons after it, and the count
// that is the news lives inside its own sentence ("Notes imported: 3"). The reasons that follow still carry their
// own counts; those fragments are a separate sentence and are left for the copy lane.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ aaaaaaaaaaa: 'my own note' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim());
  const importFile = async text => {
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p.setInputFiles('#notesFileIn', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') });
    await p.waitForTimeout(900);
    return toast();
  };

  // Every note in the file is already here: the import added nothing, and says so instead of counting zero.
  const empty = await importFile('https://youtu.be/aaaaaaaaaaa\nmy own note\n');
  assert.equal(empty, 'No notes were imported. (skipped, already have a note: 1)', 'an import that added nothing names the state: ' + empty);
  assert.doesNotMatch(empty, /Notes imported: 0/, 'and never prints a zero: ' + empty);

  // One new note: the count is the news, inside its own sentence.
  const one = await importFile('https://youtu.be/bbbbbbbbbbb\na fresh note\n');
  assert.equal(one, 'Notes imported: 1', 'one imported note reads as a count inside the sentence: ' + one);

  console.log('PASS a notes import that added nothing names the state, and a real import counts inside its sentence');
}).catch(error => { console.error(error); process.exitCode = 1; });
