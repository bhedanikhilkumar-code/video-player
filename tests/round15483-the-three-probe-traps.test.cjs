// GUARD-BUDGET: 15 s - reads two text files and checks the three traps are written down
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.env.VP_TEST_ROOT || process.cwd();
const idx = fs.readFileSync(path.join(root, 'docs/lane-notes.md'), 'utf8');
const lane = fs.readFileSync(path.join(root, 'docs/lane-notes/w17.md'), 'utf8');
assert.ok(/^### Round 15483 - the three probe traps that read as defects$/m.test(lane), 'the lane note carries the round heading');
assert.ok(/data-vid/.test(lane) && /aria-label/.test(lane), 'trap 1: rows by their list, chips by their label');
assert.ok(/content-visibility/.test(lane) && /scrollIntoView|textContent/.test(lane), 'trap 2: read a row only when it is in view');
assert.ok(/elementFromPoint/.test(lane) && /Enter/.test(lane), 'trap 3: prove the press lands, and press from the keyboard too');
assert.ok(/\| \[w17\.md\]\(lane-notes\/w17\.md\) \| \d+ \|/.test(idx), 'the index still names the w17 row with a count');
console.log('the three probe traps are written down and the index row counts them');
