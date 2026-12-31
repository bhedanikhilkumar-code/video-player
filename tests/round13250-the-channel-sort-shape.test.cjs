// Round 13250 (w11): the shape of the channel sort's promise, read from the tree in under a second. The browser guard
// that drives a queue with rows whose channels are known and rows whose are not ships in the same commit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
assert.ok(/vp-qchan5655\.v1/.test(src), 'the channel sort keeps its direction in a key of its own');
assert.ok(!/var CHANDIR_KEY = "vp-qdir5655\.v1"/.test(src), 'it does not write the rating chip\'s direction key');
assert.ok(/Sort: channels A to Z/.test(src) && /Sort: channels Z to A/.test(src), 'the chip names the order it applied, both ways');
assert.ok(/videos with no channel stayed at the end/.test(src), 'the sort says what it did with the rows it could not order');
assert.ok(/1 video with no channel stayed at the end/.test(src), 'and says it in the singular for one row');
assert.ok(/showLibErr\(unknown\.length/.test(src), 'the sentence lands on the library line, beside the chip');
assert.ok(/chanDirSet\(nextAz \? "az" : "za"\)/.test(src), 'the direction is written when the sort is applied');
assert.ok(fs.existsSync(path.join(root, 'tests/round13250-the-channel-sort.browser.cjs')), 'the browser guard ships');
console.log('round13250 shape: the stored direction, the named pile and the guard are in the tree');
