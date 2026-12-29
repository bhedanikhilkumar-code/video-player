// Round 13694 (w4): a guard that could not run is not a guard that failed.
//
// Four times tonight a guard was reported failing inside a landing and passed by hand minutes later - 12602, 13332, 12825, 13097 -
// on a box the landing's own box record says was idle. run_guard() distinguished only "killed at its budget" from everything else,
// so a browser that would not start, a module that was not installed and a timeout just inside the budget all read as the round's
// fault.
//
// This drives guard_verdict, the function the landing now uses: a passing guard, a killed one, a launch failure, an assertion
// failure, and the mutation main asked for - the same assertion failure with the guard's own budget raised above what the run took
// must stay a FAILURE, so the classification reads the evidence rather than the outcome.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
v = m.guard_verdict
out = {}
out['passed'] = v('tests/a.cjs', 0, 3.2, 60)[0]
out['killed'] = v('tests/b.cjs', None, 60.1, 60)[0]
out['launch'] = v('tests/c.cjs', 1, 2.0, 60, 'Error: Failed to launch the browser process: spawn ENOENT')[0]
out['module'] = v('tests/d.cjs', 1, 1.5, 60, "Error: Cannot find module 'playwright'")[0]
out['assert'] = v('tests/e.cjs', 1, 0.3, 60, 'AssertionError [ERR_ASSERTION]: expected 1 to equal 2')[0]
out['near_budget'] = v('tests/f.cjs', 1, 58.0, 60, '') [0]
out['mutation'] = v('tests/e.cjs', 1, 0.3, 1, 'AssertionError [ERR_ASSERTION]: expected 1 to equal 2')[0]
out['sentence'] = v('tests/c.cjs', 1, 2.0, 60, 'Error: Failed to launch the browser process: spawn ENOENT')[1]
print('PROBE' + json.dumps(out))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const got = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(got, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 700));
const c = JSON.parse(got.slice(5));

// ACCEPT: a passing guard is a pass.
assert.equal(c.passed, 'passed', 'a passing guard was not a pass: ' + c.passed);
// A killed guard could not run - that part already existed and must stay.
assert.equal(c.killed, 'could-not-run', 'a killed guard was not could-not-run: ' + c.killed);
// A browser that would not start could not run, and the sentence names the browser.
assert.equal(c.launch, 'could-not-run', 'a launch failure was reported as a failure: ' + c.launch);
assert.match(c.sentence, /browser would not start/, 'the sentence does not say what could not run: ' + c.sentence);
// A module that is not installed could not run.
assert.equal(c.module, 'could-not-run', 'a missing module was reported as a failure: ' + c.module);
// An assertion failure is a failure.
assert.equal(c.assert, 'failed', 'an assertion failure was not a failure: ' + c.assert);
// A guard that used nearly all of its own budget could not finish.
assert.equal(c.near_budget, 'could-not-run', 'a guard at 58 s of a 60 s budget was called a failure: ' + c.near_budget);
// THE MUTATION: the same assertion failure, with the guard's own budget raised above what the run took, must stay a failure.
assert.equal(c.mutation, 'failed', 'the classification read the outcome rather than the evidence: ' + c.mutation);

console.log('PASS a pass, a kill, a launch failure, a missing module, an assertion failure and the budget mutation are each named for what they are');
