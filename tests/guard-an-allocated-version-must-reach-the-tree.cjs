// GUARD-BUDGET: 60 s
// Round 16236 (w13), from w19's 16177: v206.4 allocated, merge carried 206.3.0, tag refused, nothing published.
//
// Round 16653 (w4): the second assertion pinned the exact identifier the call passes - "_ALLOCATED_VERSION" - and round 16275
// made the check ask about the CLAIMED version instead, which is the same question with the right name in it: a landing whose
// merge does not carry the version it was given must stop before the merge, whether that number was allocated or named. The
// guard now holds the call and its shape, not one spelling of the variable.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def allocated_version_reached_the_tree(allocated, tree_version):'), 'the question is asked');
assert.match(src, /if not allocated_version_reached_the_tree\(_(?:ALLOCATED|CLAIMED)_VERSION, version\):/,
  'at the version check, before the merge - the allocated or the claimed number, whichever this landing was given');
assert.ok(src.includes('would never be tagged'), 'and a tree that does not carry it stops the landing with both numbers');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'allocated-version.py')"), 'the rule is a committed fixture');

const probe = `
import sys
sys.path.insert(0, 'scripts')
import land
assert land.allocated_version_reached_the_tree('206.4', '206.4') is True, 'the tree carries what was allocated'
assert land.allocated_version_reached_the_tree('206.4', '206.3.0') is False, 'and a tree that carries another version is refused'
assert land.allocated_version_reached_the_tree('206.4', '') is False, 'no version at all is refused too'
assert land.allocated_version_reached_the_tree(None, '206.3.0') is True, 'nothing allocated, nothing to ask'
assert land.allocated_version_reached_the_tree('', '206.3.0') is True, 'and an empty allocation is nothing'
assert land.allocated_version_reached_the_tree('206.4', ' 206.4 ') is True, 'whitespace is not a version difference'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - an allocated version must reach the tree');
