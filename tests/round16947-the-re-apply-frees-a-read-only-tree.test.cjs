#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 16947 (w2), tooling: the in-lock re-apply moves the tree onto the new tip, and a prep's last step leaves part of the
// tree read-only - so the reset failed and the landing aborted with nothing committed.
//
// A prep ends with `chmod a-w tests/fixtures` (w12's order, so the commit cannot leave a .pyc behind). When the base moves
// under a landing, move_tree_onto resets the tree onto the new tip first, and git cannot unlink a read-only file:
//   error: unable to unlink old 'fixtures/seam.txt': Permission denied
//   fatal: Could not reset index file to revision '...'
//   ABORT: the base moved to ... and this landing could not put the tree on it ... nothing was committed
// Measured on this base: the tree stayed on the old commit with the old bytes. Three aborts in two lanes came from this.
// The move now frees the paths git names and retries the reset once.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo():
    d = tempfile.mkdtemp(prefix='round-read-only-move-')
    g = lambda *a: sh('git', *a, cwd=d)
    g('init', '-q'); g('config', 'user.email', 'g@example.invalid'); g('config', 'user.name', 'g')
    os.makedirs(os.path.join(d, 'fixtures'), exist_ok=True)
    open(os.path.join(d, 'fixtures', 'seam.txt'), 'w').write('one\n')
    g('add', '-A'); g('commit', '-qm', 'A')
    a = g('rev-parse', 'HEAD').stdout.strip()
    open(os.path.join(d, 'fixtures', 'seam.txt'), 'w').write('two\n')
    g('add', '-A'); g('commit', '-qm', 'B')
    b = g('rev-parse', 'HEAD').stdout.strip()
    g('reset', '--hard', '-q', a)
    g('update-ref', 'refs/remotes/origin/main', a)
    return d, a, b

out = {}
d, a, b = repo()
fixture = os.path.join(d, 'fixtures', 'seam.txt')
os.chmod(fixture, 0o444)
os.chmod(os.path.join(d, 'fixtures'), 0o555)          # the prep's last step
stopped = None
try:
    land.move_tree_onto(d, b, 'land: moved the tree to %s')
except SystemExit as e:
    stopped = e.code
finally:
    try:
        os.chmod(os.path.join(d, 'fixtures'), 0o755)
        os.chmod(fixture, 0o644)
    except OSError:
        pass
out['stopped'] = stopped
out['head_is_tip'] = sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip() == b
out['body'] = open(fixture).read().strip()
out['local_ref_is_tip'] = sh('git', 'rev-parse', 'refs/remotes/origin/main', cwd=d).stdout.strip() == b
print(json.dumps(out))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 35000 });
assert.equal(r.status, 0, 'the driver did not finish: ' + (r.stderr || r.stdout || '').slice(-400));
const out = JSON.parse(r.stdout.trim().split('\n').pop());
assert.equal(out.stopped, null, 'the move onto the new tip aborted on a read-only tree (exit ' + out.stopped + ')');
assert.equal(out.head_is_tip, true, 'the tree is on the new tip after the move');
assert.equal(out.body, 'two', 'the tree carries the new tip\'s bytes, not the old commit\'s');
assert.equal(out.local_ref_is_tip, true, 'and the local origin/main points at the tip, so a prep that resets to it applies onto it');
console.log('ok round16947');
