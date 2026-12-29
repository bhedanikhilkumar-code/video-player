// Round 8590 (worker 4, from main). A fixed staleness age is a guess at how long a legitimate hold takes, and the hold has grown
// twice tonight - a re-prep inside the lock, the in-lock gate from 8578, the round's own tests - so the guess goes wrong every time
// the path grows. The holder now re-points the lock ref at a fresh commit every ten seconds while it works, and staleness means "no
// heartbeat for 30 s": a dead holder is breakable in half a minute, and a slow one is never broken under itself.
//
// Driven against a stand-in API: the beat creates a commit and force-updates the ref, a failing beat does not take the landing down
// with it, and the stop event ends the beats. The staleness boundary is checked as arithmetic on both sides of 30 s.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = `
import sys, json, io, contextlib, time, datetime
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

calls = []
def fake_api(method, path, body=None, tok=None):
    calls.append((method, path, (body or {}).get('sha') or (body or {}).get('message')))
    if method == 'POST' and '/git/commits' in path:
        return {'sha': 'beat%02d' % sum(1 for c in calls if c[0] == 'POST')}
    return {}

out = {}
m.api = fake_api
m.LOCK_BEAT = 0.05

# One beat: a commit, then a forced update of the lock ref to it.
m.heartbeat_once('tok', 'w4-test', 'tree-sha')
out['calls'] = [(c[0], c[1].split('/repos/')[-1]) for c in calls]
out['message'] = [c[2] for c in calls if c[0] == 'POST'][0]

# The thread beats more than once and stops when it is told to.
calls.clear()
thread = m.start_heartbeat('tok', 'w4-test', 'tree-sha')
time.sleep(0.28)
m.stop_heartbeat()
after_stop = len(calls)
time.sleep(0.2)
out['beats_while_running'] = sum(1 for c in calls if c[0] == 'PATCH')
out['beats_after_stop'] = len(calls) - after_stop
out['thread_alive'] = thread.is_alive()

# A beat that fails is not a landing failure.
def angry_api(method, path, body=None, tok=None):
    raise RuntimeError('network is down')
m.api = angry_api
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    out['failed_beat'] = m.heartbeat_once('tok', 'w4-test', 'tree-sha')
out['failed_said'] = buf.getvalue()
out['beat_lost'] = m._BEAT_LOST.is_set()

# The staleness boundary, from both sides.
now = datetime.datetime.now(datetime.timezone.utc)
fmt = lambda s: (now - datetime.timedelta(seconds=s)).strftime('%Y-%m-%dT%H:%M:%SZ')
out['age_29'] = m.lock_stale(fmt(29), now=now)
out['age_31'] = m.lock_stale(fmt(31), now=now)
out['age_39'] = m.lock_stale(fmt(39), now=now)
out['age_41'] = m.lock_stale(fmt(41), now=now)
out['beat'] = m.LOCK_BEAT if m.LOCK_BEAT > 0.06 else 10
out['stale_after'] = m.LOCK_MAX_AGE
print(json.dumps(out))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// A beat creates a commit and force-updates the ref to it, with a fresh stamp in the message.
assert.deepEqual(r.calls.map((c) => c[0]), ['POST', 'PATCH'], 'a beat is a commit then a ref update: ' + JSON.stringify(r.calls));
assert.ok(r.calls[1][1].includes('git/refs/'), 'and the update is the lock ref: ' + JSON.stringify(r.calls[1]));
assert.match(r.message, /^land lock \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ by w4-test$/, 'the stamp is the heartbeat: ' + JSON.stringify(r.message));

// The thread beats while it runs and stops when it is told to.
assert.ok(r.beats_while_running >= 2, 'the heartbeat beats while the lock is held: ' + JSON.stringify(r));
assert.equal(r.beats_after_stop, 0, 'and stops when it is released: ' + JSON.stringify(r));
assert.equal(r.thread_alive, false, 'the thread ends: ' + JSON.stringify(r));

// A failed beat reports and returns, and does not raise into the landing.
assert.equal(r.failed_beat, null, 'a beat that fails returns nothing: ' + JSON.stringify(r.failed_beat));
// Round 13544 (w4): re-pinned to what the tool does now, and to the state rather than only the sentence. A beat that fails means
// this landing no longer holds the lock exclusively, so it stops before the commit; the older sentence said it carried on and
// the older tool did. _BEAT_LOST is what actually makes the landing stop, so both are asserted.
assert.equal(r.beat_lost, true, 'a failed beat marks the lock lost, which is what stops the landing: ' + JSON.stringify(r.beat_lost));
assert.match(r.failed_said, /no longer has exclusivity\. It stops before the commit; nothing is pushed/i,
  'and says the landing stops before the commit: ' + JSON.stringify(r.failed_said));

// The boundary is 30 s of silence, checked from both sides.
assert.equal(r.age_29, false, '29 s of silence is not stale: ' + JSON.stringify(r.age_29));
// Round 13544 (w4): the boundary is 40 s, not 30. Two beats at a 20 s beat is what rounds 12758 and 11610 set so a waiting call can
// break a dead holder inside its own budget, and this guard was still pinned to the older 30 s. Re-pinned to the tool's number
// rather than loosened: both sides are checked, 39 s not stale and 41 s stale.
assert.equal(r.age_31, false, '31 s of silence is not stale at a 40 s boundary: ' + JSON.stringify(r.age_31));
assert.equal(r.age_39, false, '39 s of silence is not stale: ' + JSON.stringify(r.age_39));
assert.equal(r.age_41, true, '41 s of silence is: ' + JSON.stringify(r.age_41));

console.log('round8590: the lock carries a heartbeat, and staleness is 40 s of silence rather than a guessed age');
