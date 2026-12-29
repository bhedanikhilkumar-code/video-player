// Round 13876 (playlists lane, tooling): a prep copied from another round must re-point its --files list, not only its
// paths. Tonight the 13845 prep was copied from 13848 and kept a file list without docs/lane-notes.md, so the landing
// refused on a tree that was correct: the note raised the index row and the index was never declared.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'launching.md'), 'utf8');
const head = note.indexOf('## A prep derived from another round');
assert.ok(head >= 0, 'the derived-prep section is still in the note');
const rule = note.indexOf('A copied prep re-points its files list');
assert.ok(rule > head, 'the note carries the declaration rule in the derived-prep section');
const next = note.indexOf('\n## ', head + 3);
const section = note.slice(head, next > 0 ? next : note.length);
[['the rule', 'files list'], ['the symptom', 'declared'],
 ['the proof', 'dry-run'], ['what it is not', 'not the check']].forEach(function (pair) {
  assert.ok(section.indexOf(pair[1]) >= 0, 'the section names ' + pair[0] + ' (' + pair[1] + ')');
});
const idx = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes.md'), 'utf8');
const m = idx.match(/\| \[launching\.md\]\(lane-notes\/launching\.md\) \| (\d+) \|/);
assert.ok(m, 'the index has a launching row');
assert.equal(Number(m[1]), (note.match(/^## /gm) || []).length, 'the index row matches the section count');
console.log('PASS the declaration rule is in the notes, with the symptom that finds it');
