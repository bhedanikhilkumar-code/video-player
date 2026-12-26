// Round 13285 (w11): the shape of the tag breakdown's remainder row, read from the tree in under a second. The browser
// guard that drives the real card ships in the same commit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
assert.ok(/"Other tags": \[/.test(src), 'the remainder row has its own translated label');
assert.ok(/return \{ rows: rows, taggedSecs: taggedSecs, allSecs: allSecs3451 \}/.test(src), 'the render is handed the time on every tag, not only the tags with a minute of it');
assert.ok(/var tgRestSecs3451 = Math\.max\(0, tr3451\.allSecs - tgListed3451\)/.test(src), 'the row holds the time the list does not draw');
assert.ok(/var tgTotal3451 = Math\.round\(tr3451\.allSecs \/ taggedSecs \* 100\)/.test(src), 'its share is the rest of the apportionment\'s own total, which can pass 100 here');
assert.ok(/var tgRestPct3451 = Math\.max\(0, tgTotal3451 - tgPrinted3451\)/.test(src), 'and it is a subtraction from the rows already printed, never a second apportionment');
assert.ok(/tgRestPct3451 < 1 \? T\("<1%"\)/.test(src), 'a remainder under half a percent says "<1%" rather than "0%"');
assert.ok(/can add up to more than 100%/.test(src), 'the note that explains the over-100% case is still there');
assert.ok(fs.existsSync(path.join(root, 'tests/round13285-the-rest-of-the-tags.browser.cjs')), 'the browser guard ships');
console.log('round 13285 shape: the all-tags total, the remainder row and the guard are in the tree');
