// GUARD-BUDGET: 60 s
// Round 16261 (w13), from w16's 16211: e36159eb carries 215.1.0, its parent carries 215.1.0, v215.1 stayed 16256's c1d0d4ae.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def a_claimed_version_carries_its_file(claimed, files, tooling=False):'), 'the question has a name');
assert.ok(src.includes('if not a_claimed_version_carries_its_file('), 'and it is asked');
assert.ok(src.includes('package.json is not in its files list'), 'the refusal names the file');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'a-claimed-version-carries-its-file.py')"), 'the rule is a committed fixture');
const ask = src.indexOf('if not a_claimed_version_carries_its_file(');
const gate = src.indexOf("gate_tree(root, args.base, flags, gate_patches(args), env, 'the prepared tree'");
assert.ok(ask > 0 && gate > ask, 'it is asked before the gate runs');

const probe = `
import sys
sys.path.insert(0, 'scripts')
import land

land.claimed_version_file_rule = lambda: True
# a round that carries a version and names package.json goes on
assert land.a_claimed_version_carries_its_file('v215.1', ['package.json', 'app-1.js']) is True
# one that carries a version and leaves it out is refused
assert land.a_claimed_version_carries_its_file('v215.1', ['app-1.js', 'tests/x.test.cjs']) is False
assert land.a_claimed_version_carries_its_file('v215.1', []) is False
# a tooling round claims no version, and one that claims none is asked nothing
assert land.a_claimed_version_carries_its_file(None, ['scripts/land.py']) is True
assert land.a_claimed_version_carries_its_file('v215.1', ['scripts/land.py'], tooling=True) is True
# whitespace is not a difference
assert land.a_claimed_version_carries_its_file('v215.1', [' package.json ']) is True
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a claimed version is carried by the file list');
