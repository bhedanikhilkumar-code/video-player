// Round 13795 (playlists lane, tooling): the rule that a prep runs twice, and the four symptoms it cost tonight, are written
// where the next lane will read them. The guard holds all four: a rule that loses one of its symptoms is a rule that reads
// as advice about the other three.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'launching.md'), 'utf8');
const head = note.indexOf('## A prep runs twice');
assert.ok(head >= 0, 'the lane note carries the rule as its own section');
const section = note.slice(head);
[['the rule', 'function of the tree'],
 ['the lane-note row', 'the index says 102'],
 ['the version bump', 'over a base of 63.2.0'],
 ['the version stepping', 'rather than one step above the base'],
 ['the bundle read from the tree', 'read from the tree instead of HEAD']].forEach(function (pair) {
  assert.ok(section.indexOf(pair[1]) >= 0, 'the section still names ' + pair[0] + ' (' + pair[1] + ')');
});
console.log('PASS the prep-runs-twice rule names all four symptoms it cost');
