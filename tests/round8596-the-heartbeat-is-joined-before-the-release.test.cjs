// Round 8596 (worker 4). The heartbeat's stop only set a flag, so a beat could still be in flight when the release ran - and from the
// first landing after the heartbeat, every release answered 422 twice before the read-back found the ref gone. That is the shape of a
// delete racing a ref update on the same ref. stop_heartbeat now joins the thread, bounded, so the release starts from a quiet ref.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const py = `
import sys, json, time
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
state = {"in_flight": 0, "beats": 0}
def slow_api(method, path_, body=None, tok=None):
    state["in_flight"] += 1
    time.sleep(0.4)
    state["in_flight"] -= 1
    if method == "POST":
        state["beats"] += 1
        return {"sha": "beat%d" % state["beats"]}
    return {}
m.api = slow_api
m.LOCK_BEAT = 0.05
thread = m.start_heartbeat("tok", "w4-test", "tree-sha")
time.sleep(0.12)
started = time.time()
m.stop_heartbeat()
stopped_after = time.time() - started
print(json.dumps({"stopped_after": round(stopped_after, 3), "in_flight_after_stop": state["in_flight"],
  "thread_alive": thread.is_alive(), "beats": state["beats"]}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.ok(r.beats >= 1, 'the heartbeat beat at least once before it was stopped: ' + JSON.stringify(r));
assert.equal(r.in_flight_after_stop, 0, 'when the stop returns, no api call is still running: ' + JSON.stringify(r));
assert.equal(r.thread_alive, false, 'and the thread is finished: ' + JSON.stringify(r));
assert.ok(r.stopped_after >= 0.3, 'the stop waited for the beat it interrupted: ' + JSON.stringify(r));
console.log('round8596: the heartbeat is stopped and joined before the release touches the ref');
