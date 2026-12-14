/* Round 8137 (w2): round 8124 found a shortcut-sheet row that said "10 seconds" in all three languages
   while the keys moved five, and round 8125 found a limit sentence whose number the code contradicted.
   Both were numbers that reached a person and were wrong. This is the same question asked of the whole
   translation table, which is cheap to ask: if the English states a number, the Hindi and the Gujarati
   have to state one too. A translation that quietly drops the digit turns "under 200 KB" into "under
   some size" - the person still reads a sentence, still trusts it, and no longer knows the limit.
   Measured before writing this: 1244 translated strings contain a digit, and none of them loses one in
   Hindi or Gujarati. So this pins what is true rather than fixing what is broken - the same shape as
   round 8126 did for the chip rows.
   Not covered, deliberately: whether the number is the RIGHT one (that is 8125's job for limits and
   8126's for chips), and the feature-finder rows whose third field is a selector rather than a
   translation, which are excluded by shape rather than by trusting a count. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const dec = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const INDIC = /[\u0900-\u097F\u0A80-\u0AFF]/;
// Round 9587: an HTML entity is a character, not a stated number - "bin&#39;s" holds an apostrophe, not a 39 - so
// entities come out before anything is counted. Without this the check asks a translation to reproduce an entity's
// digits, which is how a correct Hindi sentence fails.
const ENTITY = /&(?:#\d+|#x[0-9a-fA-F]+|[a-z]+);/g;
const digits = (s) => (s.replace(ENTITY, "").match(/\d/g) || []).length;

const rows = [];
// "english": ["hindi", "gujarati"]
for (const m of src.matchAll(/"((?:\\.|[^"\\])*)"\s*:\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g)) {
  rows.push({ en: m[1], hi: m[2], gu: m[3] });
}
// ["#selector", "english", "hindi"] - the third field here is a translation, not a selector
for (const m of src.matchAll(/\[\s*"(#[^"]+)"\s*,\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g)) {
  rows.push({ en: m[2], hi: m[3], gu: '' });
}

const bad = [];
const seen = new Set();
let checked = 0;
for (const r of rows) {
  const en = dec(r.en);
  if (!/\d/.test(en.replace(ENTITY, ""))) continue;
  const hi = dec(r.hi), gu = dec(r.gu);
  if (!INDIC.test(hi) && !INDIC.test(gu)) continue;   // not a translation row at all
  const key = en + '|' + r.hi + '|' + r.gu;
  if (seen.has(key)) continue;
  seen.add(key);
  checked++;
  const n = digits(en);
  if (digits(hi) < n) bad.push({ en, side: 'Hindi', got: hi, want: n, has: digits(hi) });
  if (gu && digits(gu) < n) bad.push({ en, side: 'Gujarati', got: gu, want: n, has: digits(gu) });
}
assert.ok(checked > 900, 'the table still holds the strings this checks: ' + checked);
assert.deepEqual(bad.map((b) => b.en + ' (' + b.side + ')'),
  [], 'no translation drops a number the English states: ' + JSON.stringify(bad.slice(0, 5), null, 1));

console.log('PASS round8137: ' + checked + ' translated strings state every number the English states, in Hindi and in Gujarati');
