// Round 8830 (w6): the shared test README keeps the rules other lanes put in it.
//
// 8829 replaced tests/README.md with a copy taken from a branch cut on 12 December, and 351 lines of instrument rules
// landed since were deleted - including the two paragraphs the round was adding, which were already on main. Nothing
// failed: no guard read the file, and the round's own test only read the page source.
//
// This is the guard that would have caught it. It does not pin a line count - a number in a header goes stale the way
// round 3480's did - it pins rules from different eras of the file and a floor under its length, so a whole-file
// replacement from an old branch fails, and a lane that adds a rule does not.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = path.join(__dirname, 'README.md');
const text = fs.readFileSync(file, 'utf8');
const lines = text.split('\n').length;

const RULES = [
  'A probe that changes the state to make a measurement stable can delete the',
  'A text-contrast number is sampled behind the glyphs, not across the element',
  'When a parity check names a defect, name the reader and the line.',
  'A second reader is only a defect if it computes the same number.',
];
const missing = RULES.filter((r) => text.indexOf(r) < 0);
assert.deepEqual(missing, [], 'every rule this guard names is still in tests/README.md: ' + JSON.stringify(missing));

assert.ok(lines >= 700, 'tests/README.md still holds the rules other lanes landed (it had 788 lines on 2026-12-17, and a whole-file replacement from an old branch is what this catches): ' + lines + ' lines');

console.log('Round 8830: tests/README.md holds all ' + RULES.length + ' named rules and ' + lines + ' lines');
