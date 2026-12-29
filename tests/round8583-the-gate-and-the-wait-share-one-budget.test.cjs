// Round 8583 (worker 4, from main through w6's five attempts on one bundle round). The gate takes 60 to 90 s on this box and the lock
// wait had its own 60 s budget, so the two competed for one call and the gate always won: a bundle round arrived at the lock with
// nothing left to wait with and aborted with a sentence about its own budget - "this call had no time left in its own budget to wait
// for it, because the work before the lock spent it". Five attempts on one round.
//
// They share one budget now, and the split follows whether there is anything to wait for: nobody holds the lock and the gate may use
// the whole call, because there is no wait to protect; someone holds it and the gate is capped so the wait keeps MIN_WAIT. The
// invariant is the point, and it is arithmetic, so it is checked as arithmetic across a range of budgets - plus the one behaviour that
// can be driven: a gate that overruns its share is killed and says why.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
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
out = {"free": m.gate_share(False), "unknown": m.gate_share(None), "rows": []}
for budget in (60, 90, 105, 118, 150, 240):
    share = m.gate_share(True, budget=budget)
    wait = m.lock_wait_budget(share, budget=budget)
    out["rows"].append({"budget": budget, "share": share, "wait": wait})
out["min_wait"] = m.MIN_WAIT
out["reserve"] = m.LOCK_RESERVE
print(json.dumps(out))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// Nothing to wait for: no cap at all, not a zero-second one.
assert.equal(r.free, null, 'a free lock does not cap the gate');
assert.equal(r.unknown, null, 'and an unreadable lock does not cap it either, because capping for a free lock costs a round its gate');

// Someone holds it: the wait always keeps its floor, whatever the call budget is.
// The gate's share is exactly what the call leaves once the wait's floor and the commit's reserve are set aside.
for (const row of r.rows) {
  const room = row.budget - r.min_wait - r.reserve;
  assert.equal(row.share, Math.max(0, room), 'the gate gets what is left after the floor and the reserve: ' + JSON.stringify(row));
  assert.ok(row.share <= row.budget, 'and never more than the call: ' + JSON.stringify(row));
  if (room >= 30) {
    assert.ok(row.wait >= r.min_wait, 'when the call can afford it, the wait keeps its floor: ' + JSON.stringify(row));
  } else {
    // A call too short for the gate, the wait and the commit together cannot be made to fit by promising each a minimum. Said
    // here rather than hidden: at these budgets the wait gets what is left, which is the honest answer and the reason the
    // message names the call rather than the holder.
    assert.ok(row.share === 0 || row.share === room, 'and a call too short gives the gate the remainder: ' + JSON.stringify(row));
  }
}

// The behaviour: a gate that overruns its share is killed, names the share and says nothing was committed.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gate8583-'));
fs.mkdirSync(path.join(tmp, 'scripts'));
fs.writeFileSync(path.join(tmp, 'scripts', 'prepush-check.sh'), 'sleep 30\n');
const driver = `
import sys, json, io, contextlib
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
buf = io.StringIO()
out = {}
try:
    with contextlib.redirect_stdout(buf):
        m.gate_tree(${JSON.stringify(tmp)}, "0" * 40, [], [], dict(__import__("os").environ), "the prepared tree", timeout=1)
    out["verdict"] = "passed"
except SystemExit as e:
    out["verdict"] = "stopped %s" % e.code
out["said"] = buf.getvalue()
print(json.dumps(out))
`;
const killed = JSON.parse(execFileSync('python3', ['-c', driver], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.equal(killed.verdict, 'stopped 3', 'a gate past its share stops the landing: ' + JSON.stringify(killed.verdict));
assert.match(killed.said, /the gate was still running at 1 s and was killed, because the landing lock is held and the wait needs its share/,
  'and says why, in the words of the budget it broke: ' + JSON.stringify(killed.said));
assert.match(killed.said, /Nothing was committed/, 'and what it did not do');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8583: the gate and the lock wait share one budget, and the wait keeps its floor whenever there is something to wait for');
