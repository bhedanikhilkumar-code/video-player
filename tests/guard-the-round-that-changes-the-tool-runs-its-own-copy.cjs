// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and rounds 15438/15455: a round that changes scripts/land.py must run the copy it prepared.
//
// The landing re-execs into origin/main's land.py when its copy differs from main's. For the round that is changing that file, the prep's
// work is replaced by main's copy and every change is invisible where it matters - measured: a trace on the aborting line never printed in
// the tree whose grep showed it present before launch.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fixture = path.join(root, 'tests', 'fixtures', 'reexec-guard.py');
assert.ok(fs.existsSync(fixture),
  'the re-exec rule must be a committed module at tests/fixtures/reexec-guard.py, so the landing and its guard run the same code');

const probe = `
import importlib.util
spec = importlib.util.spec_from_file_location('reexec_guard', 'tests/fixtures/reexec-guard.py')
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)

argv = ['--lane', 'w13', '--branch', 'w13/round-1', '--files', 'scripts/land.py', 'tests/x.cjs', '--patch', '/tmp/patch-1.py']
assert g.round_patches_land_py(argv), 'a round whose file list carries scripts/land.py must not re-exec out of its own change'

argv = ['--lane', 'w13', '--branch', 'w13/round-1', '--files', 'index.html', 'app-1.abc.js']
assert not g.round_patches_land_py(argv), 'a round that does not touch the tool keeps the re-exec'
assert not g.round_patches_land_py([]), 'an empty invocation is not a round that edits the tool'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a round that changes scripts/land.py runs the copy it prepared');
