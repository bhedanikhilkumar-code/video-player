// Round 12453 (playlists lane): the card carries one copy chip, and it names the copy "X copy".
//
// The More menu carried two chips that did one job: Duplicate and Make a copy. They named their copies differently ("X
// copy" against "X (2)"), and a person had to choose between two words that mean the same thing. The one the app
// documents in its feature finder and its guards press by name is Make a copy, so Duplicate is gone and the clearer
// naming stayed.
//
// Mutation check: put a Duplicate chip back, put its row back, or put the "(2)" naming back, and this guard names it.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

assert.ok(!/btn\(T\("Duplicate"\)/.test(html), 'no chip is called Duplicate any more');
assert.ok(!html.includes('"Duplicated as"'), 'and the sentence only that chip could say is gone with it');
// Round 12462: the removal left one row behind - the chip's longer name - so this guard reads the whole table now,
// not just the sentences the chip printed.
assert.ok(!html.includes('"Duplicate playlist"'), 'and the row only that chip could spell is gone with it');

const copy = html.indexOf('btn(T("Make a copy")');
assert.ok(copy > 0, 'the one copy chip is there');
const end = html.indexOf('\n      });\n', copy);
assert.ok(end > copy, 'the copy chip has an end');
const naming = html.slice(copy, end);
assert.match(naming, /var base = pl\.name\.slice\(0, 33\) \+ " copy", nm = base, k = 2;/,
  'it names the copy the way the app names copies: ' + JSON.stringify(naming.split('\n').filter((l) => /base|name: nm/.test(l)).join(' ')));
assert.match(naming, /name: nm\.slice\(0, 40\)/, 'and keeps the name inside the 40 the card holds');
assert.ok(!/\(2\)/.test(naming), 'the old "(2)" naming is gone: ' + JSON.stringify(naming.split('\n').filter((l) => /base|name: nm/.test(l)).join(' ')));
console.log('PASS the card carries one copy chip, and it names the copy "X copy"');
