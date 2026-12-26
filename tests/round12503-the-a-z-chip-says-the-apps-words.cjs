// Round 12503 (playlists lane): the A-Z sort chip says the words the app says, and the words its own confirmation says.
//
// The playlist card's chip read "Sort A-Z" while its own toast said "Playlist sorted A to Z: <name>", and while every
// other A-Z control in the app says "A to Z" - the playlist list's own sort chip, the queue's, Watch later's and the
// rest. One action, two spellings on the same press, and the card held the only chip label in the page that says "A-Z".
//
// Mutation check: put "Sort A-Z" back and this guard names it.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const labels = [...html.matchAll(/btn\(T\("((?:[^"\\]|\\.)*)"\)/g)].map((m) => m[1]);
const aToZ = labels.filter((l) => /A-Z|A to Z/.test(l));
assert.ok(aToZ.length >= 1, 'the card still has its A-Z chip: ' + JSON.stringify(aToZ));
assert.deepEqual(aToZ, ['Sort A to Z'], 'every A-Z chip label says the app\'s words, found ' + JSON.stringify(aToZ));
assert.ok(!/^\s*"Sort A-Z":\s*\[/m.test(html), 'and the row for the old spelling is gone from the table');
const said = /toastUndo\(T\("Playlist sorted A to Z:"\)/.test(html);
assert.ok(said, 'the chip\'s own confirmation still says "A to Z", which is what the label now matches');
console.log('PASS the A-Z chip and its own confirmation say the same words, and they are the app\'s');
