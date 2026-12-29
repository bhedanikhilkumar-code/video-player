// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w11/w17's bundle aborts: the delete set must be recomputed at commit time, not carried from plan time.
//
// --delete is read from the prep before the lock is taken. The base moves while the landing waits, the re-apply retires a different
// bundle, and the CLI still names the old one: "app-1.a928f9faf5.js is declared absent, but the commit does not carry its deletion".
// The rule lives in tests/fixtures/delete-set.py, so this guard proves the rule itself against a real git repository and does not
// depend on which tree the landing happens to test it in.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fixture = path.join(root, 'tests', 'fixtures', 'delete-set.py');
assert.ok(fs.existsSync(fixture),
  'the delete-set rule must be a committed module at tests/fixtures/delete-set.py, so the landing and its guard run the same code');

const probe = `
import importlib.util, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('delete_set', 'tests/fixtures/delete-set.py')
ds = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ds)

root = tempfile.mkdtemp(prefix='guard-delete-set-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True)
git('init', '-q')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
open(os.path.join(root, 'app-1.aaaa.js'), 'w').write('old bundle\\n')
open(os.path.join(root, 'keep.txt'), 'w').write('kept\\n')
git('add', '-A')
git('commit', '-q', '-m', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()
os.remove(os.path.join(root, 'app-1.aaaa.js'))

module = os.path.join(root, 'module.py')
open(module, 'w').write('WHOLEFILE_1 = "app-1.aaaa.js 0000000000000000000000000000000000000000000000000000000000000000 absent"\\n')

# The plan-time name is stale: the base never had app-1.bbbb.js, and the module retires app-1.aaaa.js which it does have.
got = ds.carry_declared_deletions(root, base, [module], ['app-1.bbbb.js'], say=False)
assert got == ['app-1.aaaa.js'], 'a declared-absent path the base has must be carried and a name the base never had must be dropped: %r' % (got,)

# A name the base really has stays, so an ordinary delete is not lost.
got = ds.carry_declared_deletions(root, base, [], ['app-1.aaaa.js', 'keep.txt'], say=False)
assert got == ['app-1.aaaa.js', 'keep.txt'], 'the paths the base has must survive the recompute: %r' % (got,)

# A path the base never had, named only by the plan, is dropped: there is nothing to delete.
got = ds.carry_declared_deletions(root, base, [], ['app-1.never.js'], say=False)
assert got == [], 'a name the base never had must not be carried: %r' % (got,)

print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the delete set is recomputed from the module against the base being committed');
