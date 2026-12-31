// Round 11790 (w2): the downloader's error line is translated - showErr runs every message through T() - but six of the
// sentences it is handed have no Hindi or Gujarati row, so in those languages a person reads English. Found by scanning
// every literal showErr() is called with, not by reading the card.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const page = pageSource();
const rows = (page.match(/": \[\s*"/g) || []).length;
assert.ok(rows > 3000, 'premise: the assembled page carries the dictionary rows (' + rows + ' found)');

// every literal the downloader's error line can be handed: showErr("...") and the two sentences chosen by a ternary.
const literals = new Set();
for (const m of page.matchAll(/showErr\((?!T\()"([^"]{6,200})"/g)) literals.add(m[1]);
for (const m of page.matchAll(/"(The queue is full \(\d+ items\)\.[^"]*)"/g)) literals.add(m[1]);
// Round 14462 (queue lane): the premise reads the count it measures instead of a number written when the line was
// longer. Measured 2026-12-26: four literals are left - the paste and clipboard sentences - and each of them
// has its Hindi and Gujarati row, which the assertions below check one by one. A guard that pins the count
// goes red when the line legitimately shrinks, and a red nobody can read is worse than a floor.
assert.ok(literals.size >= 4, 'premise: the downloader error line still has literals of its own (' + literals.size + ' found)');

const missing = [];
const untranslated = [];
const DEV = /[\u0900-\u097F]/, GUJ = /[\u0A80-\u0AFF]/;
for (const s of literals) {
  const at = page.indexOf('"' + s + '": [');
  if (at < 0) { missing.push(s); continue; }
  const pair = page.slice(at, at + 500).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
  if (!pair || !pair[1] || !pair[2]) missing.push(s);
  // Round 11938 (w2): this guard named a translated row and could not see whether it was translated - a row with the
  // English sentence in both slots passed it. Measured 2026-12-18: replacing the Hindi of "That request is not
  // supported." with the English left this guard green. The two strings must be in Devanagari and in Gujarati.
  else if (!DEV.test(pair[1]) || !GUJ.test(pair[2])) untranslated.push(s + ' -> ' + JSON.stringify([pair[1], pair[2]]));
}
assert.deepEqual(missing, [], 'every downloader error sentence has a Hindi and a Gujarati row: missing ' + JSON.stringify(missing));
assert.deepEqual(untranslated, [], 'every row is in its own script, not the English sentence twice: ' + JSON.stringify(untranslated));
