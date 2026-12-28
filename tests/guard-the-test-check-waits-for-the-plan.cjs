// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10's 15418: the --test check must ask its question of the plan, not of a list that does not exist yet.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

in_base = lambda t: t == 'tests/on-main.test.cjs'
# A test the plan carries is fine; one neither the plan nor the base has is the refusal's case.
assert m.tests_missing_from_plan(['tests/x.test.cjs'], ['tests/x.test.cjs', 'scripts/land.py'], in_base) == [], \\
    'a test the plan carries must pass'
assert m.tests_missing_from_plan(['tests/x.test.cjs'], ['scripts/land.py'], in_base) == ['tests/x.test.cjs'], \\
    'a test neither the plan nor the base has must be refused'
assert m.tests_missing_from_plan(['tests/on-main.test.cjs'], [], in_base) == [], \\
    'a test already on the branch is a witness and stays allowed'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the test check asks the plan');
