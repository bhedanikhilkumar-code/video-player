// GUARD-BUDGET: 30 s
// Round 16873 (w4): a lock held by this lane own dead process is reclaimed at once, not waited out.
//
// w14 lost five landings to it: the lock said "held 23 s ago by w14-round-16822" - the lane own killed process - and 23 s is
// under the 40 s a corpse needs, so the lane waited its whole budget behind itself and then aborted. The pid in the lock message
// is the evidence: on this box, a pid that is not running cannot be a live holder. Another lane pid says nothing about this box,
// so only a lock under our own branch is read this way, and a live pid is never broken whatever its stamp says.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, os, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

dead = 999999
alive = os.getpid()
MINE = 'w4/round-90001'
THEIRS = 'w16/round-90002'
out = {
  'own_dead_5s': land.lock_abandoned(5, MINE, False, holder_pid=dead, lane=MINE),
  'theirs_dead_5s': land.lock_abandoned(5, THEIRS, False, holder_pid=dead, lane=MINE),
  'own_alive_5s': land.lock_abandoned(5, MINE, False, holder_pid=alive, lane=MINE),
  'theirs_dead_45s': land.lock_abandoned(45, THEIRS, False, holder_pid=dead, lane=MINE),
}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report each decision: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.equal(v.own_dead_5s, true,
  'a lock under our own branch whose pid is not running is this call own corpse - it must be reclaimed at once, which is '
  + 'what five w14 landings waited out');
assert.equal(v.theirs_dead_5s, false,
  'another lane pid says nothing about this box, so that lock is still a wait at 5 s');
assert.equal(v.own_alive_5s, false, 'and a pid that is running is a live holder, never broken');
assert.equal(v.theirs_dead_45s, true, 'while the stale threshold still clears a stranger corpse');
console.log('ok - this lane own dead hold is reclaimed at once, and nothing else changes');
