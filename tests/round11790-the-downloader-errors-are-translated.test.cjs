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
assert.ok(literals.size >= 6, 'premise: the downloader error line still has literals of its own (' + literals.size + ' found)');

const missing = [];
for (const s of literals) {
  const at = page.indexOf('"' + s + '": [');
  if (at < 0) { missing.push(s); continue; }
  const pair = page.slice(at, at + 500).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
  if (!pair || !pair[1] || !pair[2]) missing.push(s);
}
assert.deepEqual(missing, [], 'every downloader error sentence has a Hindi and a Gujarati row: missing ' + JSON.stringify(missing));
