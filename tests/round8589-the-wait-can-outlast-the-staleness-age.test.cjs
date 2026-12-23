// Round 8589 (worker 4, from main through three aborts in a row). The lock wait was capped at 60 s and the lock only went stale at
// 90 s, so a lane could not outlast a holder that was 73 s in: the parameters guaranteed the loss. Measured on one night - three
// landings gave up at 46 s, 48 s and 61 s of waiting against holders 71 s, 73 s and 85 s old, and a stale break happened at 93 s.
//
// Round 13607 (w3-storage, from main): that 93 s is history now, not a live bound. The lock gained a heartbeat, so a holder re-points
// refs/locks/land at a fresh commit every LOCK_BEAT seconds while it works, and staleness stopped meaning "held too long" and
// started meaning "no heartbeat". A live hold spans a prep, the in-lock gate and the round's own tests, and it grows whenever that
// path grows, so any constant compared against total hold goes red the next time the path does - which is what happened here.
// A legitimate hold is not broken under itself, because what is broken is silence, not duration.
//
// The relationship is therefore the beats, and the call budget is the other half of it: a lane that cannot reach the threshold
// inside one call pays a whole call to learn nothing. Round 11610 did exactly that three attempts in a row, and round 12758 rejected
// three beats at 60 s for the same reason, since a waiting call has only its budget less WAIT_RESERVE to spend on the lock.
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
print(json.dumps({"beat": m.LOCK_BEAT, "max_age": m.LOCK_MAX_AGE, "wait": m.LOCK_WAIT, "budget": m.CALL_BUDGET,
                  "reserve": m.WAIT_RESERVE}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const reachableInOneCall = r.budget - r.reserve;   // what a lane can actually spend waiting, the reserve keeps the rest
assert.ok(r.max_age >= 2 * r.beat, 'two missed beats are the threshold, not a guess at how long a legitimate hold takes: ' + JSON.stringify(r));
assert.ok(r.max_age <= reachableInOneCall, 'and a waiting lane can reach it inside one call, or it pays a whole call to learn nothing (11610): ' + JSON.stringify(r));
assert.ok(r.wait > r.max_age, 'and the wait can outlast the age, so a dead holder is detectable inside one wait: ' + JSON.stringify(r));

console.log('round8589: staleness is two missed beats, reachable inside one call, and the wait can outlast the age');
