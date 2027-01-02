// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10's traceback: the rule's fixture must be found from the repository, not from wherever land.py runs.
//
// A landing that runs the tooling copy (/tmp/land-tooling-XXXX/land.py) looked for tests/fixtures/delete-set.py beside that copy and died
// with FileNotFoundError, which stopped every bundle round before it could commit.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
assert.ok(fs.existsSync(path.join(root, 'tests', 'fixtures', 'delete-set.py')),
  'the delete-set rule must be a committed module at tests/fixtures/delete-set.py');

const probe = `
import os, subprocess, sys, tempfile, types

root = os.getcwd()
# A repository with a bundle the base has and the tree no longer carries, and a module that declares it absent.
repo = tempfile.mkdtemp(prefix='guard-fixture-root-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=repo, capture_output=True, text=True)
git('init', '-q'); git('config', 'user.email', 'g@example.invalid'); git('config', 'user.name', 'g')
open(os.path.join(repo, 'app-1.aaaa.js'), 'w').write('old\\n')
git('add', '-A'); git('commit', '-q', '-m', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()
module = os.path.join(repo, 'module.py')
open(module, 'w').write('WHOLEFILE_1 = "app-1.aaaa.js 0 absent"\\n')
os.makedirs(os.path.join(repo, 'tests', 'fixtures'), exist_ok=True)
import shutil
shutil.copy(os.path.join(root, 'tests', 'fixtures', 'delete-set.py'), os.path.join(repo, 'tests', 'fixtures', 'delete-set.py'))

# The tooling copy: land.py runs from a directory outside the repository, as a real landing does.
tooling = tempfile.mkdtemp(prefix='land-tooling-guard-')
m = types.ModuleType('land')
m.__file__ = os.path.join(tooling, 'land.py')
src = open(os.path.join(root, 'scripts', 'land.py'), encoding='utf-8').read()
exec(compile(src, m.__file__, 'exec'), m.__dict__)

got = m.carry_declared_deletions(repo, base, [module], [], say=False)
assert got == ['app-1.aaaa.js'], 'the rule must be found from the repository even when land.py runs outside it: %r' % (got,)

# And when the tree has no fixture at all, the plan's list is passed through rather than crashing a landing.
bare = tempfile.mkdtemp(prefix='guard-no-fixture-')
got = m.carry_declared_deletions(bare, base, [], ['app-1.aaaa.js'], say=False)
assert got == ['app-1.aaaa.js'], 'a missing rule must not be a crash in the middle of a landing: %r' % (got,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the rule fixture is found from the repository');
