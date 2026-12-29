// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and 15470: every rule fixture must be found from the repository, not from wherever land.py runs.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
for (const f of ['delete-set.py', 'plan-identity.py', 'sha-normalize.py', 'reexec-guard.py']) {
  assert.ok(fs.existsSync(path.join(root, 'tests', 'fixtures', f)), 'the rule fixture ' + f + ' must be committed under tests/fixtures');
}

const probe = `
import os, shutil, tempfile, types
root = os.getcwd()
tooling = tempfile.mkdtemp(prefix='land-tooling-guard-')
m = types.ModuleType('land')
m.__file__ = os.path.join(tooling, 'land.py')
exec(compile(open(os.path.join(root, 'scripts', 'land.py'), encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)
assert hasattr(m, '_rule_fixture'), 'one helper must answer for every rule fixture, so none is left resolving from this file'
for name in ('delete-set.py', 'plan-identity.py', 'sha-normalize.py', 'reexec-guard.py'):
    got = m._rule_fixture(root, name)
    assert got == os.path.join(root, 'tests', 'fixtures', name), 'a tooling copy must still find ' + name + ' in the repository: %r' % (got,)
bare = tempfile.mkdtemp(prefix='guard-no-fixtures-')
assert m._rule_fixture(bare, 'delete-set.py') is None, 'a tree with no rule must answer None, not raise'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - every rule fixture is found from the repository');
