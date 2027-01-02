// GUARD-BUDGET: 150 s - measured 62 s alone on this box 2026-12-30 (one boot, three small files packed into the import input).
// Round 16308 (w2, kit from w17): the notes import names the blocks it could not read. A notes file is a list of blocks - a
// youtu.be link line, then the note - and the parser keeps a block only when it starts with a youtu.be link and carries text.
// Measured: four blocks in the file, two of them unreadable (one on a full youtube.com link, one with a link and no note), and
// the import said "Notes imported: 2" with nothing about the other two. The import counts the blocks it could not read and
// names them in the same sentence now, the way its other skips are named.
//
// The file goes into the input the way the app's own guards do it: a DataTransfer with a change event, because the control is
// behind a collapsed panel and setInputFiles waits for a visibility this page does not give it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const FILES = {
    mixed: [
      'https://youtu.be/aaaaaaaaaaa', 'First note text here.', '----',
      'https://youtu.be/bbbbbbbbbbb', 'Second note text here.', '----',
      'https://www.youtube.com/watch?v=ccccccccccc', 'A note on a full youtube.com link.', '----',
      'https://youtu.be/ddddddddddd', ''
    ].join('\n'),
    unreadable: [
      'https://vimeo.com/123456789', 'A note on another site.', '----',
      'https://youtu.be/ggggggggggg', ''
    ].join('\n'),
    clean: [
      'https://youtu.be/eeeeeeeeeee', 'Third note text here.', '----',
      'https://youtu.be/fffffffffff', 'Fourth note text here.'
    ].join('\n')
  };
  const toast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  });
  const pack = (text, name) => p.evaluate(({ text, name }) => {
    const inp = document.getElementById('notesFileIn');
    if (!inp) return 'no import input';
    const dt = new DataTransfer();
    dt.items.add(new File([text], name, { type: 'text/plain' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return 'sent';
  }, { text, name });
  const settle = (prev) => p.waitForFunction((was) => {
    const t = document.getElementById('vpToast');
    return t && (t.textContent || '').replace(/\s+/g, ' ').trim() !== was;
  }, prev, { timeout: 12000 }).catch(() => {});

  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], qcur: null, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1400);

  // 1. four blocks in the file, two of them unreadable
  assert.equal(await pack(FILES.mixed, 'mixed.txt'), 'sent', 'premise: the notes import input is on the page');
  await settle('');
  await p.waitForTimeout(800);
  const mixed = await toast();
  const notes = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')).length);
  assert.ok(/Notes imported: 2/.test(mixed), 'the two readable notes were not reported: ' + JSON.stringify(mixed));
  assert.equal(notes, 2, 'the two readable notes were not stored: ' + notes);
  assert.ok(/could not be read: 2/.test(mixed), 'the two unreadable blocks were not named: ' + JSON.stringify(mixed));

  // 2. a file whose blocks are all unreadable says so with a count
  await pack(FILES.unreadable, 'unreadable.txt');
  await settle(mixed);
  await p.waitForTimeout(800);
  const unreadable = await toast();
  assert.ok(/no notes to import/i.test(unreadable), 'the all-unreadable file did not say it had no notes: ' + JSON.stringify(unreadable));
  assert.ok(/could not be read: 2/.test(unreadable), 'the two unreadable blocks were not named: ' + JSON.stringify(unreadable));

  // 3. a clean file does not raise a false alarm
  await pack(FILES.clean, 'clean.txt');
  await settle(unreadable);
  await p.waitForTimeout(800);
  const clean = await toast();
  assert.ok(/Notes imported: 2/.test(clean), 'the clean file was not reported: ' + JSON.stringify(clean));
  assert.ok(!/could not be read/.test(clean), 'a clean file reported unreadable blocks: ' + JSON.stringify(clean));

  console.log('PASS the notes import names the blocks it could not read, and a clean file raises no false alarm');
});
