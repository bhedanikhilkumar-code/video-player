#!/usr/bin/env node
// Round 13821 (w4): the guard sample runs at the box's width, and the pool is wired to that decision rather than to a six.
//
// GUARD-BUDGET: 20
// The mapping is driven directly, and the runner is driven with a fake runner over a real temp tree so the sequential path is
// proved to still run. The pool size cannot be observed from a fake runner (the runner the tests pass is deliberately sequential),
// so the wiring is checked on the call's shape: the signature default is None and the pool takes guard_jobs().
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import importlib.util, json, os, sys, tempfile
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['map'] = {str(c): land.guard_jobs(c) for c in (1, 2, 3, 4, 6, 8, 0)}
out['box'] = land.guard_jobs()
tmp = tempfile.mkdtemp()
os.makedirs(os.path.join(tmp, 'tests'))
open(os.path.join(tmp, 'thing.html'), 'w').write('<p>hi</p>')
for n in (1, 2):
    open(os.path.join(tmp, 'tests', 'round%d-a-guard.test.cjs' % n), 'w').write("const page = 'thing.html';\n")
seen = []
class _R(object):
    returncode = 0
    stdout = ''
    stderr = ''
def runner(p):
    seen.append(os.path.basename(p))
    return _R()
import contextlib, io
report = {}
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ran, skipped, failed = land.guards_naming(tmp, ['thing.html'], runner=runner, report=report)
out['ran'] = sorted(ran)
out['failed'] = sorted(failed)
out['seen'] = sorted(seen)
out['sample_named'] = (report.get('sample') or {}).get('named')
print(json.dumps(out))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the guard sample could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the pool is the box width, capped at six', () => {
  assert.equal(r.map['1'], 1, 'one CPU gave a pool of ' + r.map['1']);
  assert.equal(r.map['2'], 2, 'two CPUs gave a pool of ' + r.map['2']);
  assert.equal(r.map['4'], 4, 'four CPUs gave a pool of ' + r.map['4']);
  assert.equal(r.map['6'], 6, 'six CPUs gave a pool of ' + r.map['6']);
  assert.equal(r.map['8'], 6, 'eight CPUs gave a pool of ' + r.map['8'] + ', above the cap of six');
  assert.equal(r.map['0'], 1, 'a box that reports no CPUs gave a pool of ' + r.map['0']);
});

check('this box reports a pool it can actually run', () => {
  assert.ok(r.box >= 1 && r.box <= 6, 'this box gave a pool of ' + r.box);
});

check('the sample still runs its guards on a tree that names one file', () => {
  assert.ok(r.seen.length >= 1, 'the fake runner saw no guard at all');
  assert.equal(r.failed.length, 0, 'guards failed: ' + r.failed.join(', '));
  assert.equal(r.ran.length, r.seen.length, 'the runner ran ' + r.seen.length + ' and ' + r.ran.length + ' came back as run');
});

check('the runner is wired to that decision rather than to a hardcoded six', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
  assert.match(src, /def guards_naming\([^)]*jobs=None[^)]*\)/, 'the runner still defaults jobs to a fixed number');
  assert.match(src, /jobs = guard_jobs\(\) if jobs is None else max\(1, int\(jobs\)\)/, 'the pool does not take its width from guard_jobs()');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
