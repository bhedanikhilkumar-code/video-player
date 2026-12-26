// Guard: the lane note says which version round 14750 carries at its merge.
// Run with: node tests/round14807-the-lane-note-says-which-version-14750-carries.test.cjs
// GUARD-BUDGET 20
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/w4.md'), 'utf8');
assert.ok(/14750/.test(note) && /112\.2\.0/.test(note), 'the lane note names 14750 and the version it carries (112.2.0)');
assert.ok(/never paid/.test(note), 'the lane note says the version was never paid');
// and the ledger row is the lander's own: it exists, and it carries no version claim, because a prep that writes one there
// loses it at commit time and leaves a red guard behind - which is exactly what round 14802 did.
const rows = fs.readFileSync(path.join(root, 'rounds/NUMBERS.md'), 'utf8').split('\n');
const row = rows.find((l) => /^\|\s*14750\s*\|/.test(l));
assert.ok(row, 'the ledger still has a row for 14750, written by the landing');
assert.ok(!/112\.\d/.test(row), 'the 14750 row carries no version claim of its own - the ledger row is the lander\'s, the note lives here: ' + row.trim().slice(0, 140));
console.log('ok - ' + root + ' records 14750 as carrying 112.2.0 in its lane note');
