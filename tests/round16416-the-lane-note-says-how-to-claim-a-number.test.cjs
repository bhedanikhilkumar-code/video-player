// Round 16416 (w11): the lane note carries the one command that claims a round number before the prep starts.
// Three rounds went to numbers that were already held (16403 merged under w2, 16406 claimed by w30 at the gate), and each
// abort cost a prep and a relaunch. Picking is claiming, so the note says to pick before prepping.
// GUARD-BUDGET: 5 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const note = fs.readFileSync('docs/lane-notes/w11.md', 'utf8');
assert.ok(/^## Round 16416 \(w11\): how this lane claims a round number$/m.test(note),
  'the lane note has the section on claiming a number');
const sec = note.slice(note.indexOf('## Round 16416 (w11)'));
assert.ok(sec.includes('python3 scripts/land.py --number --lane <lane> --why "<what the round does>"'),
  'the note carries the command that picks and claims in one call: ' + JSON.stringify(sec.slice(0, 200)));
assert.ok(/refs\/claims\/<number>/.test(sec), 'the note says the pick creates the claim ref');
assert.ok(/not from the first line/i.test(sec), 'the note says which line of that output the number is on');
console.log('round16416: the lane note says how this lane claims a round number before it preps');
