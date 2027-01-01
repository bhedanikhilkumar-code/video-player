// Round 9187: the note search finds the other spelling of a word.
//
// "Find in all notes" compared the note's raw text with the typed word, so a note written with the nukta
// was found by that spelling only: "फ़ाइल" found it, "फाइल" said no notes match. Notes are the one place
// in the app where the text is the reader's own, so this is the search most likely to meet a word typed
// the other way.
//
// Both sides fold now, and the match is mapped back to the characters it came from, so the snippet is cut
// around the word as the note writes it and the mark covers that spelling.
const assert = require('node:assert/strict');

const NOTE = 'यहाँ फ़ाइल के बारे में लिखा है और आँकड़े भी';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate((note) => {
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: note }));
  }, NOTE);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const find = (word) => p.evaluate((w) => new Promise((res) => {
    const inp = document.getElementById('noteFindIn'), out = document.getElementById('noteFindOut');
    inp.value = w; inp.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => res({
      text: out.textContent.trim(),
      marks: Array.from(out.querySelectorAll('.lshl5558')).map((m) => m.textContent),
    }), 700);
  }), word);

  const exact = await find('फ़ाइल');
  assert.ok(/फ़ाइल/.test(exact.text), 'the exact spelling finds the note (' + exact.text.slice(0, 60) + ')');
  assert.deepEqual(exact.marks, ['फ़ाइल'], 'and marks it');

  const plain = await find('फाइल');
  assert.ok(!/No notes match/.test(plain.text), 'the plain spelling finds the note too (' + plain.text.slice(0, 60) + ')');
  assert.ok(/फ़ाइल/.test(plain.text), 'and the snippet shows the word as the note writes it');
  assert.deepEqual(plain.marks, ['फ़ाइल'], 'the mark covers the spelling in the note');

  assert.deepEqual(errors, []);
  console.log('PASS the note search finds the other spelling of a word');
}).catch((e) => { console.error(e); process.exitCode = 1; });
