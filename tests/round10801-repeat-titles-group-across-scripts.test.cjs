// Round 10801 (w17): the repeat-titles grouping normalises a title with an ASCII-and-Indic character class, so a Hebrew,
// Arabic, Cyrillic, Greek, Thai or CJK title normalises to nothing and its repeats are never found. The fix is the app's
// own normaliser, read out of the bundle here rather than restated, so this test measures the code that ships.
//
// What a normaliser change has to answer is what it does to titles that already grouped, so the corpus below carries the
// old expression alongside and compares key for key: every Latin and Indic sample must keep the key it had, and the two
// forms of an accented title must now agree with each other.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(ROOT).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(bundle, 'the page bundle is in the tree');
const src = fs.readFileSync(path.join(ROOT, bundle), 'utf8');
const m = src.match(/function norm\(t\)\{return ([^\n]*?)\}\n/);
assert.ok(m, 'the repeat-titles normaliser is in the bundle');
const shipped = new Function('t', 'return ' + m[1] + ';');
const oldClass = 'a-z0-9\\u0900-\\u0dff';
const before = (t) => String(t || '').toLowerCase().replace(new RegExp('[^' + oldClass + ']+', 'g'), '');

// The titles a person actually saves, and what each one has to do.
const KEEPS_ITS_KEY = [
  ['Hello World', 'a plain Latin title'],
  ['hello world!', 'the same title, lower case and punctuated'],
  ['Hello, World.', 'the same title, punctuated differently'],
  ['Track 12 \u2013 Mix', 'a title with a number and a dash'],
  ['\u0917\u093e\u0928\u093e \u090f\u0915', 'a Hindi title'],
  ['\u0a97\u0ac0\u0aa4 \u0a8f\u0a95 \u0aac\u0ac7', 'a Gujarati title']
];
const NOW_GROUPS = [
  ['\u05e9\u05d9\u05e8 \u05d1\u05e2\u05d1\u05e8\u05d9\u05ea', 'a Hebrew title'],
  ['\u05e9\u05d9\u05e8 \u05d1\u05e2\u05d1\u05e8\u05d9\u05ea!', 'the same Hebrew title, punctuated'],
  ['\u0645\u0648\u0633\u064a\u0642\u0649 \u0639\u0631\u0628\u064a\u0629', 'an Arabic title'],
  ['\u041f\u0435\u0441\u043d\u044f \u043e \u0434\u043e\u043c\u0435', 'a Cyrillic title'],
  ['\u03a4\u03c1\u03b1\u03b3\u03bf\u03cd\u03b4\u03b9 \u03b1', 'a Greek title'],
  ['\u0e40\u0e1e\u0e25\u0e07\u0e44\u0e17\u0e22', 'a Thai title'],
  ['\u6b4c\u306e\u30bf\u30a4\u30c8\u30eb', 'a Japanese title']
];

for (const [title, why] of KEEPS_ITS_KEY) {
  assert.equal(shipped(title), before(title), why + ' keeps the key it had before this round: ' + JSON.stringify(title));
  assert.ok(shipped(title).length >= 6, why + ' is long enough to group: ' + JSON.stringify(title));
}
for (const [title, why] of NOW_GROUPS) {
  assert.equal(before(title), '', why + ' normalised to nothing before this round: ' + JSON.stringify(title));
  assert.ok(shipped(title).length >= 6, why + ' now normalises to a key long enough to group: ' + JSON.stringify(title));
}
// The two Hebrew forms have to land on one key, or a pair saved with different punctuation is still never found.
assert.equal(shipped('\u05e9\u05d9\u05e8 \u05d1\u05e2\u05d1\u05e8\u05d9\u05ea'), shipped('\u05e9\u05d9\u05e8 \u05d1\u05e2\u05d1\u05e8\u05d9\u05ea!'),
  'a Hebrew title and the same title punctuated share one key');

// The one place the key changes for a title that already grouped: an accent used to vanish, so "Caf\u00e9 mix" and "Cafe mix"
// grouped; it is now part of the title. Both spellings of the accent agree, which the old expression did not do.
assert.equal(shipped('Caf\u00e9 mix'), shipped('cafe\u0301 mix'), 'the two spellings of an accented title share one key');
assert.equal(shipped('Caf\u00e9 mix'), 'caf\u00e9mix', 'an accent is part of the title now, not dropped from it');
assert.notEqual(shipped('Caf\u00e9 mix'), shipped('Cafe mix'), 'and an accented title no longer collides with the unaccented one');

// A title that is only punctuation or only symbols still has no key, which is what keeps the card from grouping noise.
assert.equal(shipped('\ud83c\udfb5\ud83c\udfb5\ud83c\udfb5'), '', 'a title of nothing but symbols has no key');

console.log('PASS the repeat-titles normaliser keeps ' + KEEPS_ITS_KEY.length + ' keys, groups ' + NOW_GROUPS.length +
  ' scripts it used to skip, and treats the two spellings of an accent as one title');
