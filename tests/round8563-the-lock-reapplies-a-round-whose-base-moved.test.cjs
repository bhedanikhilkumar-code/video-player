// Round 8563 (worker 4, from main). The prep runs before the first attempt and outside the lock, so the base it applied to can
// move while the lane waits for the lock and runs its tests - and then the commit is made against a base that has already moved,
// which conflicts on index.html and the bundle every time. Worker 2 lost the same three-line Hindi fix three times that way while
// app-1 was relinked three times in four minutes.
//
// What this checks is the decision, driven with its effects handed in: the runner and the plan-adopter are fakes, so the test
// sees whether the round was re-applied and what was adopted, rather than inferring it from a printed line. The wiring into
// main() is a shape assertion at the end and is labelled as one - it says the call sits inside the lock, not that the lock path
// behaves, which only a real landing can show.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const OLD = 'a'.repeat(40), NEW = 'b'.repeat(40);

const driver = `
import sys, json
sys.path.insert(0, "scripts")
import land
calls = {"prepped": 0, "adopted": None, "said": []}
def run_prep():
    calls["prepped"] += 1
    return {"base": "${NEW}", "files": ["index.html", "app-1.deadbeef00.js"], "delete": ["app-1.feedface00.js"], "patch": "m.py"}
def adopt(plan):
    calls["adopted"] = plan
out = {}
out["same"] = land.reprep_if_base_moved("${OLD}", "${OLD}", run_prep, adopt, say=calls["said"].append)
out["prepped_after_same"] = calls["prepped"]
out["moved"] = land.reprep_if_base_moved("${OLD}", "${NEW}", run_prep, adopt, say=calls["said"].append)
out["prepped_after_moved"] = calls["prepped"]
out["adopted"] = calls["adopted"]
out["unknown"] = land.reprep_if_base_moved("${OLD}", None, run_prep, adopt, say=calls["said"].append)
out["prepped_after_unknown"] = calls["prepped"]
out["nobase"] = land.reprep_if_base_moved(None, "${NEW}", run_prep, adopt, say=calls["said"].append)
out["prepped_after_nobase"] = calls["prepped"]
out["said"] = calls["said"]
print(json.dumps(out))
`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8563-'));
fs.writeFileSync(path.join(tmp, 'driver.py'), driver);
const out = JSON.parse(execFileSync('python3', [path.join(tmp, 'driver.py')], { cwd: root, encoding: 'utf8' }).trim());

// The base held still: nothing is re-applied, and the landing says so rather than staying silent about the check it made.
assert.deepEqual(out.same, ['kept', 0.0], 'a base that did not move re-applies nothing: ' + JSON.stringify(out.same));
assert.equal(out.prepped_after_same, 0, 'the prep did not run again on a base that held still');
assert.ok(out.said.some((s) => /still origin\/main \(a{8}\)/.test(s)), 'and it says the base held still: ' + JSON.stringify(out.said));

// The base moved: the round is re-applied once, and the plan that comes back is the one adopted - a bundle rename included.
assert.equal(out.moved[0], 're-prepped', 'a base that moved re-applies the round: ' + JSON.stringify(out.moved));
assert.ok(out.moved[1] >= 0, 'and reports how long that took inside the lock: ' + JSON.stringify(out.moved));
assert.equal(out.prepped_after_moved, 1, 'the prep ran exactly once for the moved base');
assert.deepEqual(out.adopted, { base: NEW, files: ['index.html', 'app-1.deadbeef00.js'], delete: ['app-1.feedface00.js'], patch: 'm.py' },
  'the new plan is what the commit will use, deletions and module included: ' + JSON.stringify(out.adopted));
assert.ok(out.said.some((s) => /the base moved while this landing waited \(a{8} -> b{8}\)/.test(s)),
  'and the line names both bases: ' + JSON.stringify(out.said));

// A tip that could not be read is not evidence that the base moved, so nothing is re-applied on a guess.
assert.deepEqual(out.unknown, ['unknown', 0.0], 'an unreadable tip re-applies nothing: ' + JSON.stringify(out.unknown));
assert.equal(out.prepped_after_unknown, 1, 'the prep did not run again when the tip could not be read');
assert.deepEqual(out.nobase, ['unknown', 0.0], 'no prep base re-applies nothing: ' + JSON.stringify(out.nobase));
assert.equal(out.prepped_after_nobase, 1, 'the prep did not run again with no base to compare');

// Shape assertion, and only that: the check is made inside the lock, after it is taken and before the commit.
//
// Round 12835 (w16): this pinned the whole two-line call, 'acquire_lock(tok, args.branch)' followed by its
// atexit.register on the next line, and went red when the call grew a root and a units argument - a change to the lock,
// not to the order this guard is about. What it means to say is that a lock is taken before the base check, so it finds
// the check first and then the nearest lock call above it, which survives the call growing arguments.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const checkAt = src.indexOf('reprep_if_base_moved(args.base');   // the call, not the definition above main()
const lockAt = src.lastIndexOf('acquire_lock(tok, args.branch', checkAt);
assert.ok(lockAt > 0, 'the lock is taken before the base check, and this guard can see it');
assert.ok(checkAt > lockAt, 'the base check is made after the lock is taken');
assert.ok(src.indexOf('def push_and_merge(') > checkAt, 'and before the commit is made');

console.log('round8563: a base that moved while the lane waited is re-applied inside the lock, and a base that held still is not');
