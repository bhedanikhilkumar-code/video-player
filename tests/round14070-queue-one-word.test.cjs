/* ROUNDMARK (w11): the queue is कतार in Hindi, and fifteen rows that name it say क्यू.
   The app says कतार in 495 rows and Gujarati says કતાર in 505, but fifteen Hindi rows that name the queue transliterate it as
   क्यू while the Gujarati in the same row says કતાર: "Queue sort" read क्यू का क्रम, "Skipping to the next queued link now."
   read अगली क्यू लिंक अब खुलेगी. A person switching language sees the queue change name.
   क्यू is the right word for a CUE, and sixteen cue keys use it correctly, so the guard separates the two concepts: a key that
   says queue, and not cue, must not use क्यू. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const KYU = 'क्यू'; // क्यू

function rowsSayingKyu(src) {
  const bad = [];
  for (const m of src.matchAll(/"((?:[^"\\]|\\.)*)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]/g)) {
    const key = m[1], hi = String(m[2] || '');
    if (!/queue/i.test(key)) continue;
    if (/\bcue\b/i.test(key)) continue;  // a cue is a different thing and क्यू is its word
    if (hi.indexOf(KYU) >= 0) bad.push(key.slice(0, 60) + ' -> ' + hi.slice(0, 60));
  }
  return bad;
}

// fixture: a queue row that says क्यू must be reported, the fixed row must not be, and a cue row is left alone
const FIXTURE = '"Queue sort": ["क्यू का क्रम", "ક્યૂનો ક્રમ"],';
assert.equal(rowsSayingKyu(FIXTURE).length, 1, 'a queue row that says क्यू is reported');
const FIXED = '"Queue sort": ["कतार का क्रम", "કતારનો ક્રમ"],';
assert.deepEqual(rowsSayingKyu(FIXED), [], 'the same row with कतार passes');
const CUE = '"Add a cue first.": ["पहले एक क्यू जोड़ें.", "પહેલા એક ક્યૂ ઉમેરો."],';
assert.deepEqual(rowsSayingKyu(CUE), [], 'a cue row keeps its क्यू');

const src = require('./page-source.cjs')();
const bad = rowsSayingKyu(src);
assert.deepEqual(bad, [], 'a row that names the queue says क्यू - the app calls it कतार in 495 rows, so use कतार');
console.log('ROUNDMARK: every row that names the queue says कतार in Hindi - 0 rows say क्यू');
