// Round 8592 (worker 4, from main and w2). Two things a lane reads, both of which were wrong about what is true.
//
// The 422: on a real landing the release DELETE answered 422 twice and the read-back found the ref gone, with git ls-remote agreeing.
// So a 422 there means "nothing to delete", not "the lock is stuck" - and before 8585 both reached lanes in the same words, which cost
// ten minutes on the case that was already fine.
//
// The budget: round8501's guard declared GUARD-BUDGET: 12 s and took 16.1 s alone on an idle box, so it was being skipped for a number
// that was never true. Measured three times at load 0.09 to 0.19: 17.1 s, 16.5 s, 16.3 s. The page boot got slower; the assertion did
// not. The declared budget is 20 s now, from the measurement.
//
// Presence checks over the page and the guard's own header, and the budget is read back through the sweep's own parser so the two agree
// about what the number is.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');
assert.match(page, /A 422 from the release call means "nothing there to delete", not "the lock is stuck"/, 'the page says what a 422 is');
assert.match(page, /the DELETE answered 422 twice, the read-back found the ref gone/, 'with the measurement behind it');
assert.match(page, /Before 8585 the two cases reached lanes in the same\s+words/, 'and why it used to cost ten minutes');

const guard = path.join(root, 'tests', 'round8501-a-dirty-load-fails-before-any-test.test.cjs');
const src = fs.readFileSync(guard, 'utf8');
assert.match(src, /GUARD-BUDGET: 20 s/, 'the guard declares the budget it actually needs');
assert.match(src, /17\.1 s, 16\.5 s, 16\.3 s/, 'with the measurement that set it');
assert.match(src, /at load average 0\.09 to 0\.19/, 'and its provenance');

// The sweep reads that header for the same number, so ask it rather than trusting a second regex.
const py = `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("sweep", "scripts/sweep-guards.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({"budget": m.declared_budget(${JSON.stringify(guard)})}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.equal(r.budget, 20, 'and the sweep parses 20 s from it: ' + JSON.stringify(r));

console.log('round8592: a 422 on the release means nothing to delete, and the dirty-load guard declares what it costs');
