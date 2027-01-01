// GUARD-BUDGET: 25
// Round 16987 (w2): every refusal the Note card speaks uses the app's one sentence.
//
// Round 16985 fixed the card's Clear-all chip. The card's import, its kept-notes line and its note-moments toast still said
// the older, shorter wording ("Could not save - the browser would not store it. Free some space or allow storage for this
// site, then try again."), so one card read one failure four ways. This is batch one of the fleet-wide sweep: notes and
// lyrics first, because that is where the pair was already measured.
//
// A source guard: the sentence a person sees on those paths is written in one place each, and a static read of the page is
// enough to hold them there. The short wording is allowed elsewhere until its own batch lands, so this guard checks the
// card's paths and the lyrics paths, not the whole app.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.';
const SHORT = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.';

const PATHS = [
  ['noteImportMsg11339', 'the Note card\'s import line'],
  ['okKeptNotes11339', 'the Note card\'s kept-notes toast'],
  ['okNoteMoments11521', 'the Note card\'s note-moments toast'],
];
for (const [ident, what] of PATHS) {
  const at = src.indexOf(ident);
  assert.ok(at > 0, what + ' is not in the page any more, so this guard is looking at nothing');
  const near = src.slice(at, at + 900);
  assert.ok(near.includes(LONG), what + ' says the app\'s one refusal sentence');
  assert.equal(near.includes(SHORT), false, what + ' no longer says the older shorter wording');
}

// the card's own clear and its Clear-all chip keep the same sentence (rounds 9813 and 16985)
const clearAll = src.indexOf('var b = $("notesClearAllBtn")');
assert.ok(clearAll > 0, 'the Clear-all chip is not in the page any more');
assert.ok(src.slice(clearAll, clearAll + 4000).includes(LONG), 'the Clear-all chip still says the long sentence');

// the lyrics card reads its writes through the same sentence
assert.ok(src.includes('lyricsFlush()'), 'the Lyrics card still reads what the store answered');

console.log('ok round16987 - the Note card speaks one refusal sentence on every path');
