// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w4's abort: the gate must be handed the full commit sha, not a short one.
//
// prepush-check compares the full commit sha of --ref with the base string it was given. A short sha prints the same and never compares
// equal - "the --ref given (70dbfb6a3) is not the base the patch was applied on (70dbfb6a3)" - and the round stops for a comparison that
// was never about the tree.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fixture = path.join(root, 'tests', 'fixtures', 'sha-normalize.py');
assert.ok(fs.existsSync(fixture),
  'the sha rule must be a committed module at tests/fixtures/sha-normalize.py, so the landing and its guard run the same code');

const probe = `
import importlib.util, os, subprocess, tempfile
spec = importlib.util.spec_from_file_location('sha_normalize', 'tests/fixtures/sha-normalize.py')
sn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sn)

root = tempfile.mkdtemp(prefix='guard-sha-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=root, capture_output=True, text=True)
git('init', '-q')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
open(os.path.join(root, 'a.txt'), 'w').write('x\\n')
git('add', '-A')
git('commit', '-q', '-m', 'one')
full = git('rev-parse', 'HEAD').stdout.strip()

assert sn.full_commit(root, full) == full, 'a full sha stays itself'
assert sn.full_commit(root, full[:9]) == full, 'a short sha becomes the full commit sha, which is what the gate compares: %r' % sn.full_commit(root, full[:9])
assert sn.full_commit(root, 'HEAD') == full, 'a ref resolves to the commit it names'
assert sn.full_commit(root, 'not-a-ref') == 'not-a-ref', 'an unresolvable value is passed through rather than turned into nothing'
assert sn.full_commit(root, '') == '', 'an empty value stays empty'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the gate is handed the full commit sha');
