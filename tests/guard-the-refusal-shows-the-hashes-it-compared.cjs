// GUARD-BUDGET: 30 s
// Round 155xx (w13), from main and w10's 15510: the "carries the base's own bytes" refusal must show what it compared.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const at = src.indexOf("carries the base\\'s own bytes for");
assert.ok(at > 0, 'the refusal must still exist');
const window = src.slice(Math.max(0, at - 2500), at + 200);

assert.ok(window.includes('REFUSAL-TRACE plan_base='), 'the refusal must print the base it compared against and the base the tree was moved to');
assert.ok(window.includes('REFUSAL-TRACE %s tree=%s base=%s'), 'and the tree hash and the base hash for each file it names');
assert.ok(src.includes("_REAPPLY_TRACE', {})['tree_base'] = moved_to"),
  'and the re-apply must record the base it moved the tree to, or the trace cannot say whether it was reset');
console.log('ok - the refusal shows the hashes it compared');
