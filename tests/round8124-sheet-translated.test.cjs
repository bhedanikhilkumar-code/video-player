/* Round 8124 (w2): the sheet's rows are translated by a table keyed on the row's id, and two of the
   59 rows had no row in that table at all - sc28 (Shift + Left / Right) and sc29 (focus the library
   search) - so a person reading the sheet in Hindi or Gujarati got English for those two lines
   halfway down and no way to tell the sheet was incomplete. A third row was worse than untranslated:
   sc2 said "10 seconds back / forward" in all three languages while the arrow keys move five, so a
   Hindi reader was told the wrong number in their own language.
   Measured before the fix: 57 of 59 rows had a Hindi and a Gujarati string, and sc2's numbers did not
   match the row it translates. After: 59 of 59, and every row's digits appear in both translations. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const rows = [...src.matchAll(/<li id="(sc\d+)">([\s\S]*?)<\/li>/g)].map((m) => ({ id: m[1], html: m[2].trim() }));
assert.ok(rows.length > 40, 'the sheet has its rows: ' + rows.length);

const triples = new Map();
for (const m of src.matchAll(/\[\s*"(#sc\d+)"\s*,\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g)) triples.set(m[1], { en: m[2], hi: m[3] });
const gu = new Map();
for (const m of src.matchAll(/"#(sc\d+)"\s*:\s*"((?:\\.|[^"\\])*)"/g)) gu.set('#' + m[1], m[2]);

const indic = /[\u0900-\u097F\u0A80-\u0AFF]/;
const digits = (s) => (s.match(/\d+/g) || []).sort().join(',');
const missing = [], wrongNumber = [];
rows.forEach((r) => {
  const id = '#' + r.id;
  const t = triples.get(id);
  if (!t || !indic.test(t.hi)) { missing.push(r.id + ' (Hindi)'); return; }
  const g = gu.get(id);
  if (!g || !indic.test(g)) { missing.push(r.id + ' (Gujarati)'); return; }
  // the numbers a row states must survive translation - a step size is not a word
  const want = digits(r.html.replace(/<[^>]+>/g, ' '));
  if (want && (digits(t.hi) !== want || digits(g) !== want)) {
    wrongNumber.push(r.id + ' en[' + want + '] hi[' + digits(t.hi) + '] gu[' + digits(g) + ']');
  }
});
assert.equal(missing.length, 0, 'every sheet row has a Hindi and a Gujarati string: ' + JSON.stringify(missing));
assert.equal(wrongNumber.length, 0, 'and every number the row states survives translation: ' + JSON.stringify(wrongNumber));

// the two rows this round added, so a later table cleanup cannot silently drop them again
['#sc28', '#sc29'].forEach((id) => {
  assert.ok(triples.has(id) && gu.has(id), id + ' keeps its Hindi and Gujarati rows');
});

console.log('Round 8124 sheet translated: ' + rows.length + ' rows, all with Hindi and Gujarati, numbers preserved');
