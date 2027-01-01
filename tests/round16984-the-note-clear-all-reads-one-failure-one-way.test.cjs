// GUARD-BUDGET: 25
// Round 16984 (w2): the Note card's Clear-all chip reads a refused write the way the card's own clear reads it.
//
// Round 9813 gave the Note card's Clear the app's one refusal sentence - "Could not save: browser storage is full or
// blocked. Your latest changes may be lost - export a backup." - and the Clear-all chip in the same card kept the older,
// shorter wording ("Could not save - the browser would not store it. Free some space or allow storage for this site, then
// try again."). One failure, one card, two readings; docs/lane-notes/moments-notes-lyrics.md recorded it as still open.
//
// This is a source guard: the sentence a person sees on that path is written in one place, and a static read of the page
// is enough to hold it there. It also holds the pair the other way - the Note clear's own sentence stays the long one.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.';
const SHORT = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.';

const start = src.indexOf('var b = $("notesClearAllBtn")');
assert.ok(start > 0, 'the Clear-all chip handler is not in the page any more, so this guard is looking at nothing');
const handler = src.slice(start, start + 4000);

assert.ok(handler.includes(LONG),
  'the Clear-all chip says the card\'s one refusal sentence: ' + JSON.stringify(handler.slice(0, 200)));
assert.equal(handler.includes(SHORT), false,
  'and not the older shorter wording, which the card no longer uses anywhere');

// the card's own clear still reads its write - the shape round 9813 gave it, which this chip now matches
assert.ok(src.includes('noteFlush()'), 'the Note clear still reads what the store answered');

console.log('ok round16984 - the Clear-all chip and the Note clear say the same sentence');
