// GUARD-BUDGET: 30 s
// Round 16876 (w4): a lock whose claim was never finished is not a lock forever.
//
// break_if_abandoned returned False the moment the lock commit carried no lock message - w13's 16041, protecting a claim being
// written between the POST of the ref and the push that carries the lock commit. A lane killed inside that second leaves the ref
// on a non-lock commit: no age, no evidence, no escape. Every other lane waits its whole budget, aborts, and only a manual ref
// delete frees the fleet.
//
// The evidence that no claim is coming is time on the SAME sha, because a claim that arrives moves the ref. This drives that:
// the first sighting is read again, the same sha inside the window is read again, the same sha past the window is broken through
// the compare-and-swap, a new sha starts its own clock, and a claim that arrived at the swap is never deleted.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const driver = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

calls = []
reads = {'n': 0}
sha = {'first': 'a' * 40, 'cas': 'a' * 40}
COMMIT = {'message': 'Merge pull request: round 16700 (w4)', 'committer': {'date': '2026-12-31T00:00:00Z'}}

def api(method, path, tok=None, quiet=False, **kw):
    calls.append(method + ' ' + path)
    if method == 'GET' and path.endswith('/git/ref/' + land.LOCK_PATH):
        reads['n'] += 1
        return {'object': {'sha': sha['first'] if reads['n'] == 1 else sha['cas']}}
    if method == 'GET' and '/git/commits/' in path:
        return COMMIT
    if method == 'DELETE':
        return {}
    raise AssertionError('unexpected call: ' + method + ' ' + path)

land.api = api

def run(dead_after, first, cas=None, clear=True):
    calls.clear()
    reads['n'] = 0
    sha['first'] = first
    sha['cas'] = cas if cas else first
    land.LOCK_PENDING_DEAD_AFTER = dead_after
    if clear:
        getattr(land, '_PENDING_LOCK_SEEN', {}).clear()
    return land.break_if_abandoned('/tmp', 'tok', lane='w4/round-16876')

out = {}
# A: first sighting - a claim may be being written, so read it again
out['fresh'] = {'broken': run(90, 'a' * 40), 'deletes': [c for c in calls if c.startswith('DELETE')]}
# B: the same sha, still inside the window - still read again
out['inside'] = {'broken': run(90, 'a' * 40, clear=False), 'deletes': [c for c in calls if c.startswith('DELETE')]}
# C: the same sha, past the window - broken, through the swap
out['past'] = {'broken': run(0, 'a' * 40, clear=False), 'deletes': [c for c in calls if c.startswith('DELETE')]}
# D: a different sha - a claim that arrived starts its own clock, and is not broken on the strength of the old one
out['moved'] = {'broken': run(0, 'c' * 40), 'deletes': [c for c in calls if c.startswith('DELETE')]}
# E: the decision was about 'a', but the ref carries 'd' by the swap - a third lane has taken it, and it is not deleted
out['swapped'] = {'broken': run(90, 'a' * 40), 'deletes': [c for c in calls if c.startswith('DELETE')]}
out['swapped'] = {'broken': run(0, 'a' * 40, cas='d' * 40, clear=False), 'deletes': [c for c in calls if c.startswith('DELETE')]}
print('RESULT ' + json.dumps(out))
`;

const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report each decision: ' + out.slice(-600));
const v = JSON.parse(m[1]);

assert.equal(v.fresh.broken, false, 'a lock with no identity seen for the first time is not broken - a lane may be writing it');
assert.deepEqual(v.fresh.deletes, [], 'and nothing is deleted: ' + JSON.stringify(v.fresh.deletes));
assert.equal(v.inside.broken, false, 'the same sha inside the window is still a claim being written');
assert.deepEqual(v.inside.deletes, [], 'and still nothing is deleted: ' + JSON.stringify(v.inside.deletes));
assert.equal(v.past.broken, true,
  'the same sha past the window is a claim that was never finished, and the lock is broken rather than waited on forever');
assert.equal(v.past.deletes.length, 1, 'and it is deleted once: ' + JSON.stringify(v.past.deletes));
assert.ok(/\/git\/refs\/locks\/land$/.test(v.past.deletes[0]), 'the lock ref is what is deleted: ' + v.past.deletes[0]);
assert.equal(v.moved.broken, false, 'a ref that moved to a new commit is a claim that arrived, and starts its own clock');
assert.deepEqual(v.moved.deletes, [], 'and is not deleted on the strength of the old sha: ' + JSON.stringify(v.moved.deletes));
assert.equal(v.swapped.broken, false, 'a ref that carries a different commit at the swap has been taken by someone else');
assert.deepEqual(v.swapped.deletes, [], 'and is never deleted by the waiter that decided about the old one: ' + JSON.stringify(v.swapped.deletes));

console.log('ok - a lock with no identity is broken only on time on the same sha, and never over a claim that arrived');
