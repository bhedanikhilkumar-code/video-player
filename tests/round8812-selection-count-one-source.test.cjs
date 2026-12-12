// Round 8812: the count of the picked files has one source. The line under the picker used to read a counter that
// every writer kept in step by hand, and a folder pick - which fills the list without touching the file input - was
// announced as "No file chosen" beside three rows and a playing file. The browser test proves the behaviour; this asks
// the source for the property that keeps it: the count is read from the list, and no parallel counter exists to drift.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

assert.doesNotMatch(src, /lpPickCount/,
  'the selection count is read from the list, not kept in a counter that writers have to remember to update');

const paint = src.match(/function lpPickPaint\(\) \{[\s\S]*?\n  \}/);
assert.ok(paint, 'the pick line has one paint function');
assert.match(paint[0], /localFiles\.length/, 'and it counts the selection');
assert.doesNotMatch(paint[0], /lpFile/,
  'it does not ask a file input how many files it holds - the input is not the selection');

console.log('PASS round 8812: the picked-file count is read from the selection in one place, with no parallel counter to fall out of step');
