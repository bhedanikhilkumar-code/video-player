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

// Round 12793 (w16): two beats, not three. A live holder beats from a thread through a long gate, so its stamp is never
// older than one beat plus jitter; two beats tolerates one failed beat and is still inside the 45 s a waiting call can
// spend, so a corpse is breakable inside one call. Three beats put it at 60 s, past that wait.
assert.equal(r.dead_after, 2 * r.beat, 'the dead threshold is two missed beats: ' + JSON.stringify(r));
assert.equal(r.live_no_branch_25, false, 'a holder that beat 25 s ago is alive even with no branch yet: ' + JSON.stringify(r));
// Round 12793 (w16): a stamp 45 s old is two missed beats, and the beat runs through a gate from its own thread - so this
// is a holder that stopped, not one that is busy. It is abandoned, and that is the w13 shape: killed between the push
// and the merge, its branch still on the remote.
assert.equal(r.live_no_branch_45, true, 'a stamp two beats old is a holder that stopped, not one that is busy: ' + JSON.stringify(r));
assert.equal(r.dead_65_no_branch, true, 'a holder that has not beaten for 65 s is dead: ' + JSON.stringify(r));
assert.equal(r.dead_65_with_branch, true, 'and a stopped beat kills it even when the branch exists: ' + JSON.stringify(r));
assert.equal(r.stale_25, false, 'the stale rule cannot break a beating lock: ' + JSON.stringify(r));
// Round 12793 (w16): the stale age is the same number now, so a stamp 45 s old reads stale as well as abandoned - one
// threshold, one meaning: two beats without a beat.
assert.equal(r.stale_45, true, 'a stamp two beats old reads stale too, one threshold with one meaning: ' + JSON.stringify(r));
assert.equal(r.stale_65, true, 'and it breaks one that has stopped: ' + JSON.stringify(r));
assert.equal(r.own_corpse_25, false, 'a lane cannot reclaim its own live hold: ' + JSON.stringify(r));
assert.equal(r.own_corpse_65, true, 'but it can reclaim its own dead one: ' + JSON.stringify(r));
// Round 12793 (w16): round 12763 removed the round-marker test from corpse_reclaimable - a lock that has stopped beating
// under this lane's own name is this lane's dead hold whatever the holder is called, and requiring a round number in
// the name left a corpse under a plain lane name unreclaimable. What still protects a live holder is the beat, not the
// shape of its name.
assert.equal(r.shared_tag_65, true, 'a dead hold under this lane name is reclaimable whatever it is called: ' + JSON.stringify(r));
console.log('PASS a live lock is never broken, and a stopped beat always is');
