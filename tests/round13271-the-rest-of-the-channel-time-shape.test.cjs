// Round 13271 (w11): the shape of the channel breakdown's remainder row, read from the tree in under a second. The browser
// guard that drives the real card ships in the same commit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
assert.ok(/"Other channels": \[/.test(src), 'the remainder row has its own translated label');
assert.ok(/chanRestSecs8501/.test(src), 'the row holds the time the list does not draw');
assert.ok(/var restPct8501 = Math\.max\(0, 100 - chanPrinted8501\)/.test(src), 'its share is the rest of 100 after the printed rows, not a second apportionment');
assert.ok(/restPct8501 < 1 \? T\("<1%"\)/.test(src), 'a remainder under half a percent says "<1%" rather than "0%"');
assert.ok(/of time on videos with a known channel/.test(src), 'the note it adds up to is still there');
assert.ok(fs.existsSync(path.join(root, 'tests/round13271-the-rest-of-the-channel-time.browser.cjs')), 'the browser guard ships');
console.log('round 13271 shape: the remainder row, its rest-of-100 share and the guard are in the tree');
