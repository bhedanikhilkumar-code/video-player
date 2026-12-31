// Round 13806 (playlists lane, tooling): the derived-prep rule and its symptom are in the lane note beside the missing-site
// rule they belong with. The symptom is the part that makes it findable: the guard that failed belonged to the round the
// prep was copied FROM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'launching.md'), 'utf8');
const head = note.indexOf('## A prep derived from another round');
assert.ok(head >= 0, 'the note carries the derived-prep rule as its own section');
const section = note.slice(head);
[['the rule', 'carries its predecessor'],
 ['the symptom', 'belonged to 13799, not 13805'],
 ['the repair', 're-point every path']].forEach(function (pair) {
  assert.ok(section.indexOf(pair[1]) >= 0, 'the section names ' + pair[0] + ' (' + pair[1] + ')');
});
// And the rule it sits beside is still there.
assert.ok(note.indexOf('## A prep runs twice') >= 0, 'the missing-site rule is still in the note');
console.log('PASS the derived-prep rule sits beside the missing-site rule, with the symptom that identifies it');
