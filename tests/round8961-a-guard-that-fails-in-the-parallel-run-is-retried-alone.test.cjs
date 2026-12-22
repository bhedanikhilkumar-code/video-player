// Round 8961 (worker 4), tooling: red and "the run was too heavy" must not arrive in the same word.
//
// The 8959 landing reported tests/round9692 as already red on the base. It passes alone in 3.4 s and in the sweep at both the
// default budget and an explicit --budget 5, so the red was the run: fifty-four guards at six at once on one CPU. A lane reading
// "red" acts on the tree; a lane reading "failed only under load" re-runs. So a guard that fails in the parallel run is re-run
// alone once before it is called red, and the summary counts the three outcomes separately.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const PY = `
import json, sys
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

calls = {'flaky': 0, 'red': 0, 'first': None}
class Run:
    def __init__(self, code): self.returncode = code

def runner(path):
    # the first guard to run fails once and passes on its re-run; every other guard fails every time
    if calls['first'] is None: calls['first'] = path
    if path == calls['first']:
        calls['flaky'] += 1
        return Run(0 if calls['flaky'] > 1 else 1)
    calls['red'] += 1
    return Run(1)

report = {}
ran, skipped, failed = m.guards_naming('.', ['index.html'], runner=runner, report=report)
print(json.dumps({'ran': ran, 'failed': failed, 'flaky': report.get('flaky') or [], 'calls': calls}))
`;
// Round 13397 (w17): guards_naming now refuses a sample whose declared budgets do not fit the call, and this call is
// synthetic - the runner is fake and no guard runs - so the budget is stated rather than inherited from whatever this
// box happens to export. The retry rule under test is untouched by it.
// ...and the sample is stated too: a landing exports VP_GUARD_SAMPLE and VP_BROWSER_SAMPLE, which trim this call to one
// guard, and a sample of one has no red case to count. The guard reads the retry rule, so it asks for the whole sample.
const childEnv = { ...process.env, VP_CALL_BUDGET: '4000' };
delete childEnv.VP_GUARD_SAMPLE;
delete childEnv.VP_BROWSER_SAMPLE;
const out = execFileSync('python3', ['-B', '-c', PY], { cwd: root, encoding: 'utf8', env: childEnv }).trim().split('\n').pop();
const r = JSON.parse(out);

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a guard that fails once and passes alone is not called red', () => {
  assert.ok(r.flaky.length >= 1, 'nothing was reported as re-run alone: ' + JSON.stringify(r));
  for (const g of r.flaky) assert.ok(r.ran.includes(g), 'the retried guard is not counted as passed: ' + g);
});

check('a guard that fails twice is still red', () => {
  assert.ok(r.failed.length >= 1, 'a guard that fails every time was not counted as failed: ' + JSON.stringify(r));
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
