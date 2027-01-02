// Round 8566 (worker 4, from main). On a round that re-preps, the tree changed under the change, so a test that passed on the
// old tree is evidence about a tree that no longer exists. The lock runs the round's own tests on the re-prepped tree - only
// there, and only the round's tests, because the gate is the expensive part and its checks are about the change, not the base.
//
// The helper is driven with its runner handed in, so this checks what it does with a pass, a failure and the cost, rather than
// inferring it from a printed line. The wiring into the re-prep branch is a shape assertion at the end and is labelled as one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const driver = `
import sys, json
sys.path.insert(0, "scripts")
import land
ran, said = [], []
def runner_ok(t):
    ran.append(t)
    return 0, "ok"
out = {}
out["pass"] = land.run_tests_inside_lock(["a.test.cjs", "b.test.cjs"], runner_ok, say=said.append)
out["ran_ok"] = list(ran)
ran.clear()
def runner_bad(t):
    ran.append(t)
    return (0, "ok") if t == "a.test.cjs" else (1, "boom on the re-prepped tree")
out["fail"] = land.run_tests_inside_lock(["a.test.cjs", "b.test.cjs", "c.test.cjs"], runner_bad, say=said.append)
out["ran_bad"] = list(ran)
out["said"] = said
print(json.dumps(out))
`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8566-'));
fs.writeFileSync(path.join(tmp, 'driver.py'), driver);
const out = JSON.parse(execFileSync('python3', [path.join(tmp, 'driver.py')], { cwd: root, encoding: 'utf8' }).trim());

assert.equal(out.pass[0], 'passed', 'a passing set reports passed: ' + JSON.stringify(out.pass));
assert.equal(out.pass[1], null, 'and names no failing test');
assert.ok(out.pass[2] >= 0, 'and reports what the run cost, so the lock time is readable: ' + JSON.stringify(out.pass));
assert.deepEqual(out.ran_ok, ['a.test.cjs', 'b.test.cjs'], 'both tests ran on the re-prepped tree');
assert.ok(out.said.some((s) => /a\.test\.cjs passed on the re-prepped tree/.test(s)), 'and each pass is said out loud');

assert.equal(out.fail[0], 'failed', 'a failing set reports failed: ' + JSON.stringify(out.fail));
assert.equal(out.fail[1], 'b.test.cjs', 'and names the test that failed');
assert.equal(out.fail[3], 'boom on the re-prepped tree', 'and carries its output for the stop sentence');
assert.deepEqual(out.ran_bad, ['a.test.cjs', 'b.test.cjs'], 'the tests after a failure do not run: ' + JSON.stringify(out.ran_bad));

// Shape assertion, and only that: the helper is called in the re-prep branch, after the plan was adopted and before the commit.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const reprepAt = src.indexOf("if outcome == 're-prepped':");
const callAt = src.indexOf('run_tests_inside_lock(args.test, _run_one)');
assert.ok(reprepAt > 0, 'the re-prep branch is where this expects it');
assert.ok(callAt > reprepAt, 'the tests run only on a round that re-prepped');
assert.ok(src.indexOf('def push_and_merge(') > callAt, 'and before the commit is made');

console.log('round8566: the lock runs the round\'s own tests on the re-prepped tree, and stops at the first failure');
