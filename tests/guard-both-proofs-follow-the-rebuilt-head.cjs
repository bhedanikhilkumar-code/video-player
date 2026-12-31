// GUARD-BUDGET: 60 s
// Round 16334 (w13), from the bump round: the second SHA_FINAL check compared the pre-rebuild sha.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('_carried = the_commit_the_merge_carries(sha)'), 'the second proof asks about the commit the merge carries');
assert.ok(src.includes('is_parent = _carried in parents'), 'and compares that one with the merge parents');
assert.ok(!src.includes("is_parent = sha in parents"), 'the old comparison is gone');
console.log('ok - both proofs follow the rebuilt head');
