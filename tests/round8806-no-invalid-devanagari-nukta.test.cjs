// Run: node tests/round8806-no-invalid-devanagari-nukta.test.cjs
// Round 8806 (w6): a nukta (U+093C) is a mark that belongs after a plain consonant and nowhere else. The Hindi for
// "This file is not a video or audio file" spelled it after DEVANAGARI LETTER FA (U+095E), which already carries one, so
// the reader saw a mark that does not exist in the word, three times in the sentence they read when a file will not
// open; the queue filter's "clear" strings carried the same fault. This walks every Devanagari string in the page and
// the bundles for the whole class - a nukta after a letter that already carries one, a doubled nukta, a nukta after a
// matra or virama, or a nukta after anything that is not a Devanagari consonant - and pins the two corrected spellings.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const NUKTA = '\u093c';
const PRECOMPOSED = new Set(Array.from({ length: 8 }, (_, i) => String.fromCharCode(0x0958 + i))); // क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़
const CONSONANTS = new Set(Array.from({ length: 0x093a - 0x0915 }, (_, i) => String.fromCharCode(0x0915 + i)));
const MARKS = new Set([...Array.from({ length: 0x094d - 0x093e + 1 }, (_, i) => String.fromCharCode(0x093e + i))]);

const files = ['index.html'].concat(fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f)).sort());
assert.ok(files.length > 1, 'the page and its bundles are there to read: ' + JSON.stringify(files));

const bad = [];
let devanagariStrings = 0;
for (const file of files) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  if (/[\u0900-\u097f]/.test(text)) devanagariStrings++;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== NUKTA) continue;
    const prev = text[i - 1] || '';
    let why = null;
    if (PRECOMPOSED.has(prev)) why = 'after a letter that already carries a nukta (' + prev + ' U+' + prev.charCodeAt(0).toString(16) + ')';
    else if (prev === NUKTA) why = 'doubled nukta';
    else if (MARKS.has(prev)) why = 'after a matra or virama';
    else if (!CONSONANTS.has(prev)) why = 'after a character that is not a Devanagari consonant';
    if (why) bad.push(file + ' @' + i + ' nukta ' + why + ': ...' + text.slice(Math.max(0, i - 20), i + 20).replace(/\n/g, ' ') + '...');
  }
}
assert.ok(devanagariStrings >= 1, 'at least one file carries Devanagari, so the sweep is reading real text');
assert.deepEqual(bad, [], 'no Devanagari nukta sits where it cannot belong:\n' + bad.join('\n'));

// The two corrected spellings, pinned by the words themselves, so a revert to the old characters fails here even if the
// class rule above were ever loosened: फ + nukta (U+092B U+093C) in "file", and स + ा + फ + nukta in "clear".
const joined = files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
assert.ok(joined.includes('\u092b\u093c\u093e\u0907\u0932'), 'the Hindi word for file is spelled with a plain फ and one nukta');
assert.ok(joined.includes('\u0938\u093e\u092b\u093c'), 'the Hindi word for clear is spelled साफ़, with a plain फ and one nukta');
assert.ok(!joined.includes('\u095e\u093c'), 'the letter फ़ is never followed by a nukta of its own');
console.log('round8806: ' + files.length + ' files read, ' + devanagariStrings + ' carrying Devanagari, no invalid nukta');
