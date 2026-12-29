/* 14036 (w11): "Watch later" is one name in Gujarati, and the app gives it a second one.
   The feature is પછી જુઓ - 197 English keys name it and most Gujarati rows say so. Five rows that name the feature in English
   say પછી માટે instead ("for later"), so the same panel calls the same list two things: "Save all to Watch later" read
   બધું પછી માટે સેવ કરો while the row under it read પછી જુઓમાં સેવ થયું.
   One row keeps પછી માટે on purpose: "Nothing saved for later yet" says "for later" in English, not the feature name.
   The guard counts the phrase across the assembled page, which is what the card renders, and its fixture proves it can fail. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const WRONG = 'પછી માટે સેવ';

function rowsWithWrongPhrase(src) {
  // the rule is about rows that NAME the feature: an English key that says "for later" may say પછી માટે, a key that says
  // "Watch later" may not. Counting the bare phrase would flag the honest "for later" row as well.
  const bad = [];
  for (const m of src.matchAll(/"((?:[^"\\]|\\.)*)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]/g)) {
    if (!/watch later/i.test(m[1])) continue;
    if (/for later/i.test(m[1])) continue;  // the key itself says "for later", so પછી માટે is the honest translation
    if (m[3].indexOf('પછી માટે') >= 0) bad.push(m[1].slice(0, 60) + ' -> ' + m[3].slice(0, 60));
  }
  return bad;
}

// fixture: a row that names the feature with પછી માટે must be reported, and the fixed row must not be
const FIXTURE = '"Save all to Watch later": ["सब बाद के लिए सेव करें", "બધું પછી માટે સેવ કરો"],';
assert.equal(rowsWithWrongPhrase(FIXTURE).length, 1, 'a row that calls the list પછી માટે is reported');
const FIXED = '"Save all to Watch later": ["सब बाद के लिए सेव करें", "બધું પછી જુઓમાં સેવ કરો"],';
const HONEST = '"Nothing saved for later yet.": ["अभी बाद के लिए कुछ सेव नहीं है.", "પછી માટે કંઈ સેવ નથી."],';
assert.deepEqual(rowsWithWrongPhrase(HONEST), [], 'a key that says for later may say પછી માટે');
assert.deepEqual(rowsWithWrongPhrase(FIXED), [], 'the same row with પછી જુઓમાં passes');

const src = require('./page-source.cjs')();
const bad = rowsWithWrongPhrase(src);
assert.deepEqual(bad, [], 'a row that names Watch later says પછી માટે - the feature is પછી જુઓ, so say પછી જુઓમાં');
console.log('14036: every row that names Watch later says પછી જુઓ - 0 rows say પછી માટે સેવ');
