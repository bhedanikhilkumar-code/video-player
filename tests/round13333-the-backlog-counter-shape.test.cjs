// Round 13333 (w11): the shape of the Rate backlog counter, read from the tree in under a second. The browser guard that
// drives the real card ships in the same commit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
assert.ok(/1 video has no rating yet/.test(src) && /\{n\} videos have no rating yet/.test(src), 'the counter has its own sentences, singular and plural');
assert.ok(/var rbBack = todo\.length \?/.test(src), 'the counter counts the pile the list draws, not the favourites');
assert.ok(/rbBack \+ " \\u00b7 " \+ rbFav/.test(src), 'and keeps the favourites figure beside it in its own words');
assert.ok(/of your favourites are rated/.test(src), 'the favourites sentence is still there');
assert.ok(fs.existsSync(path.join(root, 'tests/round13333-the-backlog-counter-counts-the-backlog.browser.cjs')), 'the browser guard ships');
console.log('round 13333 shape: the backlog counter and its guard are in the tree');
