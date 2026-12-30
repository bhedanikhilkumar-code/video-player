// GUARD-BUDGET: 60 s
// Round 16324 (w13), from 16299: the fixture was absent at merge time, the loader answered False, the check was skipped, a duplicate merged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('so the check is ON rather than skipped'), 'the loader says the check is on');

const probe = `
import os, sys, tempfile
sys.path.insert(0, 'scripts')
import land

empty = tempfile.mkdtemp()
os.chdir(empty)
assert land.the_merge_version_rule('a', 'b') is True, 'a rule that is not in the tree leaves the check ON'

# a fixture that is there but broken is ON too
os.makedirs(os.path.join(empty, 'tests', 'fixtures'))
open(os.path.join(empty, 'tests', 'fixtures', 'a-merge-that-carries-another-version.py'), 'w').write('this is not python(')
assert land.the_merge_version_rule('a', 'b') is True, 'a rule that cannot be applied leaves the check ON'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a check that cannot read its rule is on');
