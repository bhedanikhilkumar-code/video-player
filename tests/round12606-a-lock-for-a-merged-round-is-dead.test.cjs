// Round 12585 (worker 4), from main and two lanes' evidence: a lock whose ROUND IS ALREADY MERGED is dead whatever the beat
// says. A zombie from hours ago kept re-beating a lock for a round that was on main, so the age threshold could never fire on it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
sys.argv = ['land.py']
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec); m.__name__ = 'land'; spec.loader.exec_module(m)
holder = 'w13-12555-the-comment-that-named-a-dead-helper'
print(json.dumps({
  'round_of_holder': m.holder_round(holder),
  'round_of_other': m.holder_round('w9/round-11756-gone'),
  'round_of_bare': m.holder_round('w9'),
  'beating_merged': m.lock_abandoned(5, holder, True, round_merged=True),
  'beating_unmerged': m.lock_abandoned(5, holder, True, round_merged=False),
  'beating_35_unmerged': m.lock_abandoned(35, holder, True, round_merged=False),
  'quiet_unmerged': m.lock_abandoned(65, holder, True, round_merged=False),
  'quiet_merged': m.lock_abandoned(65, holder, False, round_merged=True),
}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const r = JSON.parse(out.trim().split('\n').pop());

assert.equal(r.round_of_holder, '12555', 'the round is read out of the holder string: ' + JSON.stringify(r));
assert.equal(r.round_of_other, '11756', 'and out of a round- holder too: ' + JSON.stringify(r));
assert.equal(r.round_of_bare, '', 'a bare tag names no round: ' + JSON.stringify(r));
assert.equal(r.beating_merged, true, 'a beating lock whose round is merged is dead: ' + JSON.stringify(r));
assert.equal(r.beating_unmerged, false, 'a beating lock whose round is not merged is alive: ' + JSON.stringify(r));
// 45 s is already past LOCK_DEAD_AFTER = 40 s, so the old fixture asserted "alive" about a lock the rule calls dead. A
// beating lock INSIDE the floor is the case this line describes, and that is what it measures now.
assert.equal(r.beating_35_unmerged, false, 'and still alive inside the 40 s floor, at 35 s: ' + JSON.stringify(r));
assert.equal(r.quiet_unmerged, true, 'a quiet lock is dead whatever its round: ' + JSON.stringify(r));
assert.equal(r.quiet_merged, true, 'and a merged round is dead even with no branch: ' + JSON.stringify(r));
console.log('PASS a merged round makes a beating lock dead, and an unmerged one keeps it alive');
