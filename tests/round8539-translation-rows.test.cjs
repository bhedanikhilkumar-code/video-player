/* Round 8539: one standing check for the shape of every translation row.

   Round 6124 checks that no row mixes the two scripts, and it caught the Gujarati HA inside a
   Devanagari word in round 8538. Three more shapes of the same kind were only ever checked by hand,
   so they are checked here: a value with no Indic text at all, a Hindi and Gujarati pair that are
   identical, and a placeholder set that differs from the English.

   What this test cannot judge, and what a reader will otherwise chase: an escaped row
   ("\u092f\u0939") is translated, not empty - every value is decoded before it is read; a proper noun
   stays in Latin on purpose (YouTube, and the {name} and {size} placeholders inside a translated
   sentence); and a row whose English names both languages on purpose is not a mixed-script row. The
   row count is asserted so a parse that silently matches nothing cannot pass.

   A row that fails here is a data defect in index.html, not a test to relax: the fix is the character
   or the placeholder, the way round 8538 replaced one Devanagari HA with the Gujarati one. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const DEVANAGARI = /[\u0900-\u097F]/;
const GUJARATI = /[\u0A80-\u0AFF]/;
const ROW = /"((?:[^"\\]|\\.){1,200})"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const unescape = (raw) => { try { return JSON.parse('"' + raw + '"'); } catch (e) { return raw; } };
const ph = (t) => (t.match(/\{[a-z]+\}/g) || []).sort().join(',');

const rows = [];
let m;
while ((m = ROW.exec(src)) !== null) {
  const key = unescape(m[1]);
  const hi = unescape(m[2]);
  const gu = unescape(m[3]);
  if (!DEVANAGARI.test(hi) && !GUJARATI.test(gu) && !DEVANAGARI.test(key) && !GUJARATI.test(key)) continue;
  rows.push({ key, hi, gu });
}

assert.ok(rows.length > 10000, 'the row scan found only ' + rows.length + ' translation rows, so it is not reading the file');

const mixed = [], bare = [], same = [], placeholders = [];
for (const r of rows) {
  if (DEVANAGARI.test(r.key) && GUJARATI.test(r.key)) continue; // names both languages on purpose
  if ((DEVANAGARI.test(r.hi) && GUJARATI.test(r.hi)) || (GUJARATI.test(r.gu) && DEVANAGARI.test(r.gu))) mixed.push(r);
  const keyHasLetters = /[A-Za-z]/.test(r.key);
  if (keyHasLetters && (!DEVANAGARI.test(r.hi) || !GUJARATI.test(r.gu))) bare.push(r);
  if (r.hi.trim() === r.gu.trim()) same.push(r);
  if (ph(r.hi) !== ph(r.key) || ph(r.gu) !== ph(r.key)) placeholders.push(r);
}

const show = (list) => list.slice(0, 4).map((r) => JSON.stringify({ key: r.key.slice(0, 40), hi: r.hi.slice(0, 40), gu: r.gu.slice(0, 40) })).join('\n  ');
assert.equal(mixed.length, 0, mixed.length + ' rows mix the two scripts:\n  ' + show(mixed));
assert.equal(bare.length, 0, bare.length + ' rows have no Indic text in one column:\n  ' + show(bare));
assert.equal(same.length, 0, same.length + ' rows have identical Hindi and Gujarati:\n  ' + show(same));
assert.equal(placeholders.length, 0, placeholders.length + ' rows have a placeholder set that differs from the English:\n  ' + show(placeholders));

console.log('Round 8539 translation rows: ' + rows.length + ' rows, no mixed script, no untranslated column, no identical pair, no placeholder mismatch');
