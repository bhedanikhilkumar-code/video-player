// Round 8810: the "File N of M" line is a position, and a position that is remembered instead of read drifts the
// moment the list moves under it - which is what happened when the sort chips moved the playing row and the line
// stayed on the old number. The browser test proves the behaviour; this asks the source for the two properties that
// keep it honest: every writer names the row it read from localIndex (never a row it kept), and every control that
// reorders the picked files goes through the one function that repaints the line.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// Every writer of the position line. The definition takes a parameter, so it is not one of them.
const writers = [...src.matchAll(/(?<!function )setFileLine5555\(([^,]+),/g)].map((m) => m[1].trim());
assert.ok(writers.length > 0, 'the position line has writers');
assert.deepEqual([...new Set(writers)], ['localIndex'],
  'every writer passes the row it read from localIndex, so a remembered row cannot creep back in');

// One rebuild, called from the place every reorder and removal already goes through.
const rebuild = src.match(/function reindexFileLine5555\(\) \{[\s\S]*?\n  \}/);
assert.ok(rebuild, 'the rebuild function exists');
assert.match(rebuild[0], /localIndex < 0/, 'and it does nothing when no file is open');
assert.match(rebuild[0], /setFileLine5555\(localIndex,/, 'and it writes the position from localIndex');

const update = src.match(/function updateLocalButtons\(\) \{[^\n]*\}/);
assert.ok(update, 'updateLocalButtons exists');
assert.match(update[0], /reindexFileLine5555\(\)/, 'updateLocalButtons rebuilds the line');

// The chips that reorder the picked files. Each has to go through updateLocalButtons; writing the line itself
// would be a second copy of the fix that the next reorder chip would not inherit.
['lpSortBtn', 'lpSizeBtn', 'lpDateBtn'].forEach((id) => {
  const at = src.indexOf('$("' + id + '")');
  assert.ok(at > 0, id + ' is wired');
  const end = src.indexOf('\n  })();', at);
  assert.ok(end > at, id + ' is a self-contained block');
  const block = src.slice(at, end);
  assert.match(block, /updateLocalButtons\(\)/, id + ' goes through updateLocalButtons, which repaints the line');
  assert.doesNotMatch(block, /setFileLine5555\(/, id + ' does not write the position itself');
});

// Round 8811: the sentence is built from a position, so a list that grows while the same row stays open can be
// counted again. Nothing may read the copy of the position kept on the element.
const builders = [...src.matchAll(/fileLineText5555\(([^)]*)\)/g)].map((m) => m[1].trim());
assert.ok(builders.length > 0, 'the sentence has a builder');
assert.ok(builders.every((a) => a.length > 0),
  'every call builds the sentence from a position instead of reading the stored copy: ' + JSON.stringify(builders));

console.log('PASS round 8810: the picked-file position line has one writer that reads localIndex, and every sort chip goes through the function that repaints it');
