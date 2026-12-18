// Round 8589 (worker 4, from main through three aborts in a row). The lock wait was capped at 60 s and the lock only went stale at
// 90 s, so a lane could not outlast a holder that was 73 s in: the parameters guaranteed the loss. Measured on one night - three
// landings gave up at 46 s, 48 s and 61 s of waiting against holders 71 s, 73 s and 85 s old, and a stale break happened at 93 s.
//
// The relationship is the assertion: the staleness age sits above the longest legitimate hold with a margin, and the wait sits above
// the staleness age so a waiting lane can actually see a dead holder's lock break. A lane's own call budget is still the tighter
// limit; this only stops the two constants contradicting each other.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = `
import sys, json
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({"max_age": m.LOCK_MAX_AGE, "wait": m.LOCK_WAIT, "budget": m.CALL_BUDGET}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const longestLegitimateHold = 93;   // the stale break observed tonight, the longest a real holder ran before dying
assert.ok(r.max_age > longestLegitimateHold, 'a legitimate hold is not broken under itself: ' + JSON.stringify(r));
assert.ok(r.max_age - longestLegitimateHold >= 30, 'with a margin, not by a second: ' + JSON.stringify(r));
assert.ok(r.wait > r.max_age, 'and the wait can outlast the age, so a dead holder is detectable inside one wait: ' + JSON.stringify(r));

console.log('round8589: the wait can outlast the staleness age, so a dead holder is reachable inside one wait');
