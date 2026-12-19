// Round 12584 (worker 4), from main's measurement and w19's lost lock: land.py could break a LIVE lock on the normal state of
// every legitimate landing. The holder has no branch for its first 20-45 s - the branch is created at commit time - and the old
// rule read "no branch" as proof of death. The beat is the only honest signal.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys, datetime
sys.argv = ['land.py']
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec); m.__name__ = 'land'; spec.loader.exec_module(m)
now = datetime.datetime(2026, 12, 19, 2, 0, 0, tzinfo=datetime.timezone.utc)
def stamp(age):
    return (now - datetime.timedelta(seconds=age)).strftime('%Y-%m-%dT%H:%M:%SZ')
print(json.dumps({
  'dead_after': getattr(m, 'LOCK_DEAD_AFTER', None),
  'beat': m.LOCK_BEAT,
  'live_no_branch_25': m.lock_abandoned(25, 'w13/round-11756-gone', False),
  'live_no_branch_45': m.lock_abandoned(45, 'w13/round-11756-gone', False),
  'dead_65_no_branch': m.lock_abandoned(65, 'w13/round-11756-gone', False),
  'dead_65_with_branch': m.lock_abandoned(65, 'w13/round-11756', True),
  'stale_25': m.lock_stale(stamp(25), now=now),
  'stale_45': m.lock_stale(stamp(45), now=now),
  'stale_65': m.lock_stale(stamp(65), now=now),
  'own_corpse_25': m.corpse_reclaimable('w13/round-11756', 'w13/round-11756', 25),
  'own_corpse_65': m.corpse_reclaimable('w13/round-11756', 'w13/round-11756', 65),
  'shared_tag_65': m.corpse_reclaimable('w9', 'w9', 65),
}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const r = JSON.parse(out.trim().split('\n').pop());

assert.equal(r.dead_after, 3 * r.beat, 'the dead threshold is three missed beats: ' + JSON.stringify(r));
assert.equal(r.live_no_branch_25, false, 'a holder that beat 25 s ago is alive even with no branch yet: ' + JSON.stringify(r));
assert.equal(r.live_no_branch_45, false, 'and still alive at 45 s: ' + JSON.stringify(r));
assert.equal(r.dead_65_no_branch, true, 'a holder that has not beaten for 65 s is dead: ' + JSON.stringify(r));
assert.equal(r.dead_65_with_branch, true, 'and a stopped beat kills it even when the branch exists: ' + JSON.stringify(r));
assert.equal(r.stale_25, false, 'the stale rule cannot break a beating lock: ' + JSON.stringify(r));
assert.equal(r.stale_45, false, 'nor at 45 s: ' + JSON.stringify(r));
assert.equal(r.stale_65, true, 'and it breaks one that has stopped: ' + JSON.stringify(r));
assert.equal(r.own_corpse_25, false, 'a lane cannot reclaim its own live hold: ' + JSON.stringify(r));
assert.equal(r.own_corpse_65, true, 'but it can reclaim its own dead one: ' + JSON.stringify(r));
assert.equal(r.shared_tag_65, false, 'and a bare tag two lanes can share never reclaims: ' + JSON.stringify(r));
console.log('PASS a live lock is never broken, and a stopped beat always is');
