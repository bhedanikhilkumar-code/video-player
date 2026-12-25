// Round 11361 (w2): the library search card named a match two ways in each language. Its four filter-off labels - the
// ones that explain why a search found nothing - said मैच in Hindi, and in Gujarati said મેલ in two rows and મેચ in one,
// while the card's own action chips ("मिलान कतार में", "મેળ કતારમાં") say मिलान and મેળ, and so does the majority of the
// packs. One card, one word for a match, in both languages.
//
// Static on purpose: this is a fact about the rows the page ships. The buttons that carry these labels were seen drawn
// on 2026-12-18 (see docs/lane-notes/w2.md): with all three length keys set to the under-10-minutes bucket and a search
// word matching a video that bucket excludes, the chip appears and its accessible name is the row below.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const page = pageSource();
const rows = (page.match(/": \[\s*"/g) || []).length;
assert.ok(rows > 3000, 'premise: the assembled page carries the dictionary rows (' + rows + ' found)');

const keys = [
  "Clear the queue's Filter box so every match can show",
  'Turn off every filter so every match can show',
  'Turn off Hide shorts, Only unwatched and Only rated so every match can show',
  'Turn off the length filters so every match can show',
];
assert.equal(keys.length, 4, 'premise: four filter-off labels on the card');

for (const key of keys) {
  const at = page.indexOf('"' + key + '": [');
  assert.ok(at > 0, 'premise: the row is in the page: ' + key);
  const pair = page.slice(at, at + 500).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
  assert.ok(pair, 'premise: the row carries two languages: ' + key);
  const [, hi, gu] = pair;
  assert.match(hi, /मिलान/, 'Hindi says मिलान like the card\'s chips: ' + hi);
  assert.doesNotMatch(hi, /मैच/, 'Hindi does not say मैच on this card: ' + hi);
  assert.match(gu, /મેળ/, 'Gujarati says મેળ like the card\'s chips: ' + gu);
  assert.doesNotMatch(gu, /મેલ|મેચ/, 'Gujarati does not say મેલ or મેચ on this card: ' + gu);
}
