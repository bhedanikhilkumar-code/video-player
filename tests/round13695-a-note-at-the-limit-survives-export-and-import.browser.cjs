// Round 13695 (w9-notes): a note written at the 600-character limit comes back from the app's own export and import with
// every character it had.
//
// This is the other side of round 13671. That round made a note longer than the limit honest while it is read and cut it
// with a sentence when it is edited; this one asks whether the limit can lose anything at the size it allows. The notes
// text file is the app's own: 'Save all notes as text file' writes a title, a youtu.be link and the note, and 'Import
// notes from file' reads that same file back, adding notes for videos that have none and cutting each to 600.
//
// One case per file, on purpose: a second seeded note in the same tab is handed back the previous case's text across a
// reload and across a new URL (measured while writing 13671), so a round trip written after another case reads the wrong
// note. This file seeds before the first load and does nothing else.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const NOTE = 'N'.repeat(600);
  await p.evaluate((note) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: note }));
  }, NOTE);
  await boot();
  await p.waitForTimeout(1200);

  // Premise: the note is there, at the limit, before anything is exported.
  const seeded = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-notes.v1') || '{}').dQw4w9WgXcQ || ''));
  assert.equal(seeded.length, 600, 'premise: the store holds a 600-character note');

  // The app's own export, caught at the blob it builds.
  const exported = await p.evaluate(async () => {
    const caught = [];
    const real = URL.createObjectURL;
    URL.createObjectURL = function (blob) { caught.push(blob); return real.call(URL, blob); };
    try { document.getElementById('noteTxtBtn').click(); } finally { setTimeout(() => { URL.createObjectURL = real; }, 1500); }
    await new Promise((r) => setTimeout(r, 700));
    const texts = [];
    for (const b of caught) texts.push(await b.text());
    return texts.find((t) => t.indexOf('youtu.be') >= 0) || null;
  });
  assert.ok(exported, 'the export built a notes file');
  assert.ok(exported.indexOf(NOTE) >= 0, 'the exported file carries all 600 characters: ' + JSON.stringify(String(exported).slice(0, 120)));

  // Empty the store, then import that exact file back through the app's own input.
  await p.evaluate(() => { localStorage.setItem('vp-notes.v1', JSON.stringify({})); });
  await p.goto(p.url().replace(/[?#].*$/, '') + '?trip=1', { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const cleared = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-notes.v1') || '{}').dQw4w9WgXcQ || ''));
  assert.equal(cleared, '', 'premise: the store is empty before the import');
  await p.evaluate(async (text) => {
    const inp = document.getElementById('notesFileIn');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'notes.txt', { type: 'text/plain' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, exported);
  await p.waitForTimeout(2000);

  const back = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-notes.v1') || '{}').dQw4w9WgXcQ || ''));
  assert.equal(back.length, 600, 'the imported note is 600 characters, not fewer: ' + back.length);
  assert.equal(back, NOTE, 'and every character is the one that was written');
  assert.deepEqual(errors.filter((e) => !/favicon|net::ERR/i.test(String(e))), [], 'the page logged no errors: ' + JSON.stringify(errors.slice(0, 3)));
  console.log('round13695: a note at the 600-character limit survives the app\'s own export and import, character for character');
});
