/* Round 8744 (w6): the restore note passed T() a sentence assembled from a noun and " restored". T() looks a key up
   exactly, so the composed key matched no row and the note stayed English in Hindi and Gujarati - and three of the
   four sentences it was written for were already in the table, waiting to be reached. Round 8148's guard found the
   shape; this test holds the repair: the call passes a whole sentence, and every one of the four sentences has a row
   with both translations, so the note reads in the reader's language instead of falling back to English.

   It is a source check: it proves the row is reachable from that call, not that the note was read on screen. */
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

// 1. the call passes the whole sentence
assert.ok(src.includes('T(RESTORED9378[key])'), 'the restore note no longer passes its whole sentence to T()');
assert.ok(!src.includes('T(RESTORE_LISTS9378[key] + " restored")'), 'the composed key is back in the restore note');

// 2. the four sentences are whole keys, and each has a row with a Hindi and a Gujarati translation
const SENTENCES = ['History restored', 'Queue restored', 'Favourites restored', 'Watch later list restored'];
const missing = [], untranslated = [];
for (const s of SENTENCES) {
  const m = src.match(new RegExp('"' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '": \\[("[^"]*"), ("[^"]*")\\]'));
  if (!m) { missing.push(s); continue; }
  const hi = JSON.parse(m[1]), gu = JSON.parse(m[2]);
  if (!hi || !gu || hi === s || gu === s) untranslated.push(s + ' -> ' + JSON.stringify([hi, gu]));
}
assert.deepEqual(missing, [], 'a sentence the note can produce has no row, so it falls back to English');
assert.deepEqual(untranslated, [], 'a sentence has a row with an empty or English translation');

// 3. the table the note indexes holds exactly the four keys it is written for
const table = src.match(/var RESTORED9378 = \{([^}]*)\};/);
assert.ok(table, 'the sentence table is gone');
const keys = (table[1].match(/(\w+):/g) || []).map((k) => k.replace(':', ''));
assert.deepEqual(keys.sort(), ['favs', 'hist', 'later', 'queue'], 'the sentence table and its keys disagree');

console.log('Round 8744: the restore note passes whole sentences - ' + SENTENCES.length + ' keys, all four with both translations');
