// Round 13848 (playlists lane, tooling): a guard that goes red inside land.py's parallel sample and green alone on a clean
// tree is starvation, not a defect in the app. Three lanes read that red as a bug in the same hour.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'launching.md'), 'utf8');
const head = note.indexOf('## A guard is not a demonstration');
assert.ok(head >= 0, 'the guard section is still in the note');
const next = note.indexOf('\n## ', head + 3);
const section = note.slice(head, next > 0 ? next : note.length);
[['the symptom', 'eight-guard sample'],
 ['what it is', 'starvation'],
 ['the discriminator', 'run the guard alone on a clean tree'],
 ['why the name changes', 'one CPU'],
 ['the fix', '13821']].forEach(function (pair) {
  assert.ok(section.indexOf(pair[1]) >= 0, 'the note names ' + pair[0] + ' (' + pair[1] + ')');
});
// The note sits inside an existing section, so the lane-notes index did not have to move: its launching row still counts
// the sections launching.md has.
const idx = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes.md'), 'utf8');
const m = idx.match(/\| \[launching\.md\]\(lane-notes\/launching\.md\) \| (\d+) \|/);
assert.ok(m, 'the index has a launching row');
const sections = (note.match(/^## /gm) || []).length;
assert.equal(Number(m[1]), sections, 'the index row still matches launching.md (' + sections + ' sections)');
console.log('PASS the starvation note sits in the guard section, and the index did not move');
