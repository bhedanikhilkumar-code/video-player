// Round 11339 (w17): the notes import counts what reached the device, not what it tried to write.
//
// The import calls notesSave() and then says "Notes imported: {n}". notesSave() answers true or false, and on a refusal
// it keeps the text in memory (round 9815) so the person's words are not lost - but nothing reached the device, and the
// sentence said the notes were imported anyway. The undo half of the same handler had the same mistake with
// "Notes you edited after the import were kept: {n}"; that half only appears when an imported note was edited afterwards,
// and imported notes are keyed by YouTube id, so it cannot be reached on this box - it is guarded in the code and the
// lane note says so.
//
// The refusal is forced the way a full device forces it: setItem throws for the notes key, and nothing else changes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForFunction(() => document.getElementById('vpToast') !== null, null, { timeout: 60000 });

  // A notes file in the shape the importer reads: a youtu.be link, then the note under it.
  const pack = async (id, text) => p.evaluate(async ({ id, text }) => {
    const inp = document.getElementById('notesFileIn');
    if (!inp) return 'no import input';
    const body = 'https://youtu.be/' + id + '\n' + text + '\n';
    const dt = new DataTransfer();
    dt.items.add(new File([body], 'notes.txt', { type: 'text/plain' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return 'sent';
  }, { id, text });

  const toastText = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });

  // 1. The control first: with storage healthy the import says what it did. Without this half a broken import path would
  // read as the fix working.
  await pack('aaaaaaaaaaa', 'first note');
  await p.waitForTimeout(600);
  const healthy = await toastText();
  assert.match(healthy, /Notes imported: 1/, 'with storage healthy the import reports the note it saved; it said ' + JSON.stringify(healthy));

  // 2. Now the device refuses the notes write. The sentence must not claim the import happened.
  await clearToast();
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-notes.v1') throw new Error('QuotaExceededError');
      return real.call(this, k, v);
    };
  });
  await pack('bbbbbbbbbbb', 'second note');
  await p.waitForTimeout(600);
  const refused = await toastText();
  assert.doesNotMatch(refused, /Notes imported: 1/, 'a refused write is not reported as an import; it said ' + JSON.stringify(refused));
  assert.match(refused, /Could not save|storage/i, 'and it says the write was refused instead; it said ' + JSON.stringify(refused));

  // 3. The store really did refuse: the second note is not on the device.
  const stored = await p.evaluate(() => {
    const raw = localStorage.getItem('vp-notes.v1') || '{}';
    return Object.keys(JSON.parse(raw)).length;
  });
  assert.equal(stored, 1, 'only the first note is on the device, so the refusal was real');

  console.log('PASS the notes import counts what reached the device: the healthy import says 1, the refused one says why');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
