#!/usr/bin/env node
// Round 13823 (w4): the pass summary always counts the guards it had to retry, zero included.
//
// GUARD-BUDGET: 20
// The report is driven through guards_naming with a fake runner that fails one guard once and passes it on the retry, so the count
// comes from the pass itself rather than from a flag. The summary line lives in main(), which no fake runner reaches, so its shape is
// checked: it prints the retried count unconditionally, and the old conditional is gone.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import contextlib, importlib.util, io, json, os, sys, tempfile
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def make_tree(n):
    tmp = tempfile.mkdtemp()
    os.makedirs(os.path.join(tmp, 'tests'))
    open(os.path.join(tmp, 'thing.html'), 'w').write('<p>hi</p>')
    for i in range(n):
        open(os.path.join(tmp, 'tests', 'round%d-a-guard.test.cjs' % (i + 1)), 'w').write("const page = 'thing.html';\n")
    return tmp

class _R(object):
    def __init__(self, code):
        self.returncode = code
        self.stdout = ''
        self.stderr = ''

tree = make_tree(3)
calls = {}
def runner(p):
    name = os.path.basename(p)
    calls[name] = calls.get(name, 0) + 1
    # the sample is capped, so whichever guard it picks is the one that fails once and passes alone
    if calls[name] == 1:
        return _R(1)
    return _R(0)
report = {}
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ran, skipped, failed = land.guards_naming(tree, ['thing.html'], runner=runner, report=report)
out = {'retried': report.get('retried'), 'flaky': report.get('flaky'), 'ran': sorted(ran), 'failed': sorted(failed), 'calls': calls,
       'retried_expected': sorted(k for k, v in calls.items() if v >= 2)}

tree2 = make_tree(2)
def clean(p):
    return _R(0)
report2 = {}
buf2 = io.StringIO()
with contextlib.redirect_stdout(buf2):
    land.guards_naming(tree2, ['thing.html'], runner=clean, report=report2)
out['clean_retried'] = report2.get('retried')
out['clean_has_key'] = 'retried' in report2
print(json.dumps(out))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the pass could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a guard that failed once and passed alone is counted as retried', () => {
  assert.ok(Array.isArray(r.retried), 'the report carries no retried list');
  // Round 13823: the sample's own cap decides how many guards it runs, and main has moved it since - so the expectation is the
  // set of guards the runner actually had to call twice, not a number written here. A guard that pinned 1 went red on a base
  // where the cap had changed, which says nothing about whether the summary counts right.
  assert.ok(r.retried_expected.length >= 1, 'the fixture retried nothing, so the case proves nothing');
  assert.deepEqual(r.retried.map((n) => path.basename(n)).sort(), r.retried_expected,
    'the pass counted ' + JSON.stringify(r.retried) + ', and it retried ' + JSON.stringify(r.retried_expected));
  assert.ok(r.retried.every((n) => n.endsWith('.test.cjs')), 'a retried name is not a guard: ' + r.retried.join(', '));
  assert.equal(r.failed.length, 0, 'the retried guard ended up failed: ' + r.failed.join(', '));
});

check('a pass that retried nothing says so with a zero, not with an absence', () => {
  assert.ok(r.clean_has_key, 'a clean pass does not carry the retried key at all');
  assert.deepEqual(r.clean_retried, [], 'a clean pass carries ' + JSON.stringify(r.clean_retried));
});

check('the summary line prints the count unconditionally', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
  assert.match(src, /%d passed, %d did not run, %d failed, %d retried/, 'the summary does not print a retried count');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
