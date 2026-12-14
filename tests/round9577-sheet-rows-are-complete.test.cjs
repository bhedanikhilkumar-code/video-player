/* Round 9577 (w2): what a shortcut sheet row needs before it counts as complete.
 *
 * Five reds on main were all the same question asked five ways: a row with no Hindi string (sc2), a row with no
 * Gujarati string, a row that stays English while its neighbours change language, a translation that drops a number the
 * English states, and a row that states a limit the code does not enforce. Fixing them one at a time is how the sixth
 * arrives. This is the one check that says what a complete row is, for every row at once:
 *
 *   1. a translation entry in the list (Hindi) and in the map (Gujarati);
 *   2. every number the English row states, present in both translations - a person reading Hindi must not lose the
 *      "30 seconds" the English carries;
 *   3. a key named in the row that the app actually answers (the binding half belongs to the lane that owns the
 *      handlers, so this only checks that the row names at least one key at all).
 *
 * It reports every incomplete row in one failure, so the next one is fixed as part of the same question.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const dec = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// Every sheet row in the markup.
const rows = [...src.matchAll(/<li id="(sc\d+)">([\s\S]*?)<\/li>/g)].map((m) => ({ id: m[1], html: m[2] }));
assert.ok(rows.length >= 40, 'the sheet has its rows: ' + rows.length);

// The two translation tables: the list of triples (English, Hindi) and the map (Gujarati).
const tri = new Map();
for (const m of src.matchAll(/\["#(sc\d+)",\s*"((?:\\.|[^"\\])*)",\s*"((?:\\.|[^"\\])*)"\]/g)) {
  tri.set(m[1], { en: dec(m[2]), hi: dec(m[3]) });
}
const gu = new Map();
for (const m of src.matchAll(/"#(sc\d+)":\s*"((?:\\.|[^"\\])*)"/g)) {
  gu.set(m[1], dec(m[2]));
}

const numbersIn = (html) => (dec(html).replace(/<[^>]*>/g, ' ').match(/\d+(?:\.\d+)?/g) || []);

const problems = [];
for (const row of rows) {
  const id = row.id;
  const t = tri.get(id);
  const g = gu.get(id);
  if (!t) { problems.push(id + ': no Hindi string in the list'); continue; }
  if (!g) { problems.push(id + ': no Gujarati string in the map'); }
  if (!/<b>/.test(row.html)) problems.push(id + ': the row names no key in bold');
  const want = numbersIn(row.html);
  for (const n of want) {
    if (!new RegExp('(^|\\D)' + n.replace('.', '\\.') + '(\\D|$)').test(t.hi)) problems.push(id + ': the Hindi drops the number ' + n);
    if (g && !new RegExp('(^|\\D)' + n.replace('.', '\\.') + '(\\D|$)').test(g)) problems.push(id + ': the Gujarati drops the number ' + n);
  }
  // A translation that is still the English text is not a translation.
  if (t.hi && t.hi === t.en) problems.push(id + ': the Hindi is the English row unchanged');
  if (g && g === t.en) problems.push(id + ': the Gujarati is the English row unchanged');
}

assert.deepEqual(problems, [], 'every shortcut sheet row is complete in all three languages: ' + JSON.stringify(problems, null, 1));
console.log('PASS round9577: all ' + rows.length + ' sheet rows have a Hindi string, a Gujarati string and their numbers');
