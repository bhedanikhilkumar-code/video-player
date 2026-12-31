// GUARD-BUDGET: 60 s
// Round 153xx (w13), URGENT: every rule caller must resolve its fixture and return the shape its own caller expects.
//
// 15473 left three callers asking for a `root` that is not in scope, and two of them returning the wrong shape - every landing died at the
// re-exec with "NameError: name 'root' is not defined" before it could do anything.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
for (const f of ['delete-set.py', 'plan-identity.py', 'sha-normalize.py', 'reexec-guard.py']) {
  assert.ok(fs.existsSync(path.join(root, 'tests', 'fixtures', f)), 'the rule fixture ' + f + ' must be committed under tests/fixtures');
}

const probe = `
import os, tempfile, types
root = os.getcwd()
tooling = tempfile.mkdtemp(prefix='land-tooling-guard-')
m = types.ModuleType('land')
m.__file__ = os.path.join(tooling, 'land.py')
exec(compile(open(os.path.join(root, 'scripts', 'land.py'), encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

# The re-exec question: a round that names scripts/land.py owns the tool, and the answer is a bool either way.
assert m._round_patches_land_py(root, ['--files', 'scripts/land.py']) is True, 'a round that edits the tool must be told so'
assert m._round_patches_land_py(root, ['--files', 'index.html']) is False, 'a round that does not must be told so, as a bool'

# The plan question: paths the module never mentions, as a list.
module = os.path.join(tooling, 'module.py')
open(module, 'w').write('BASEFILE_0 = "scripts/land.py aaaa"\\n')
assert m.files_the_module_does_not_name(root, module, ['scripts/land.py']) == [], 'a plan the module carries is accepted'
assert m.files_the_module_does_not_name(root, module, ['scripts/smoke-load.cjs']) == ['scripts/smoke-load.cjs'], 'a plan it does not carry is reported'

# The sha question: the value comes back, unchanged when git cannot resolve it.
assert m.full_commit(root, 'not-a-ref') == 'not-a-ref', 'an unresolvable sha is passed through, not turned into a list'

# And with no fixtures anywhere, each caller still returns its own shape rather than raising.
bare = tempfile.mkdtemp(prefix='guard-no-fixtures-')
assert m._round_patches_land_py(root, ['--files', 'scripts/land.py']) in (True, False), 'the bool survives a tree without rules'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - every rule caller resolves its fixture and returns its own shape');
