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
  /* Stale pin (downloader): this read stripped the old "Undo (Alt+Z)" chip label and nothing else. The toast
     now ends with the undo note in words - "Notes imported: 1 - press Alt+Z to undo." on a keyboard, "tap Undo to put it
     back" on a finger (round 16530) - so the guard read the whole announcement as the sentence and called a working line
     broken. Measured on the tip: the toast reads "Notes imported: 1 - press Alt+Z to undo." and the sentence inside it is
     "Notes imported: 1". The undo clause is stripped here; the guards that own that clause (16530 and its siblings) still
     hold it. */
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent
    .replace(/\s+/g, ' ')
    .replace(/Undo \(Alt\+Z\)$/, '')
    .replace(/ ?-? ?(?:press Alt\+Z to undo|tap Undo to put it back)\.?$/, '')
    .trim());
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

  /* The clause the strip above removes is held here, so the repair does not lose it: an import that added something offers
     the undo, and the note names it in the words the pointer it is on can use (round 16530). */
  const rawOne = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').trim());
  assert.match(rawOne, /(press Alt\+Z to undo|tap Undo to put it back)\./, 'the note offers the undo in words: ' + JSON.stringify(rawOne));

  console.log('PASS a notes import that added nothing names the state, and a real import counts inside its sentence');
}).catch(error => { console.error(error); process.exitCode = 1; });
