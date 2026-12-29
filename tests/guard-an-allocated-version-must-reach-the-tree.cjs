// GUARD-BUDGET: 60 s
// Round 16236 (w13), from w19's 16177: v206.4 allocated, merge carried 206.3.0, tag refused, nothing published.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def allocated_version_reached_the_tree(allocated, tree_version):'), 'the question is asked');
assert.ok(src.includes('if not allocated_version_reached_the_tree(_ALLOCATED_VERSION, version):'), 'at the version check, before the merge');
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
