// Round 13838 (playlists lane, tooling): a seeded library row needs an eleven-character id, or the loader's validator drops
// it silently and a probe measures an empty list. Two lanes lost data to this in one morning.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'playlists.md'), 'utf8');
const head = note.indexOf('## A seeded row needs eleven characters');
assert.ok(head >= 0, 'the note carries the seeded-id rule as its own section');
const section = note.slice(head, (note.indexOf('\n## ', head + 3) > 0 ? note.indexOf('\n## ', head + 3) : note.length));
[['the rule', 'eleven'], ['the failure', 'drops it silently'], ['the cost', 'passed while proving nothing'],
 ['the count', 'validItem']].forEach(function (pair) {
  assert.ok(section.indexOf(pair[1]) >= 0, 'the section names ' + pair[0] + ' (' + pair[1] + ')');
});
const idx = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes.md'), 'utf8');
const m = idx.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
assert.ok(m, 'the index has a playlists row');
assert.equal(Number(m[1]), (note.match(/^## /gm) || []).length, 'the index row matches the section count');
console.log('PASS the seeded-id rule is in the notes, with the count it costs');
