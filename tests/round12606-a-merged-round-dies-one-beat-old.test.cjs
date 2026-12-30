// Round 12585 (worker 4), from main and two lanes' evidence: a lock whose ROUND IS ALREADY MERGED is dead whatever the beat
// says. A zombie from hours ago kept re-beating a lock for a round that was on main, so the age threshold could never fire on it.
//
// Round 13613 (w3-storage, from main): round 13362 (w12) narrowed that on purpose and this guard now measures the narrowed rule.
// A landing releases its claim right after its merge and then keeps working for up to 150 s - branch delete, pages watch - still
// holding the lock, so for that whole window every waiting lane computed merged=True and broke a live holder's lock: w13 held
// 21:27:32 to 21:29:28 tonight and w17's merge at 21:29:26 was inside it. So a merged round may shorten the staleness to one
// beat and not below it, because a beat that has not stopped is a holder that is alive. The zombie case is still covered, one
// beat later than it used to be: a merged round's lock dies at LOCK_BEAT, not at LOCK_DEAD_AFTER.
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
  'beat': m.LOCK_BEAT,
  'dead_after': m.LOCK_DEAD_AFTER,
  'round_of_holder': m.holder_round(holder),
  'round_of_other': m.holder_round('w9/round-11756-gone'),
  'round_of_bare': m.holder_round('w9'),
  'merged_at_one_beat': m.lock_abandoned(m.LOCK_BEAT, holder, True, round_merged=True),
  'merged_inside_one_beat': m.lock_abandoned(m.LOCK_BEAT - 5, holder, True, round_merged=True),
  'unmerged_inside_a_beat': m.lock_abandoned(5, holder, True, round_merged=False),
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
// 13362's rule, and the one this guard was rewritten for: a merged round shortens the wait to one beat, not below it.
assert.equal(r.merged_at_one_beat, true, 'a merged round is dead once its beat is a whole beat old: ' + JSON.stringify(r));
assert.equal(r.merged_inside_one_beat, false, 'but a merged round still beating inside one beat is alive - 13362 broke a live holder by calling it dead: ' + JSON.stringify(r));
assert.equal(r.unmerged_inside_a_beat, false, 'and an unmerged round is alive inside the beat: ' + JSON.stringify(r));
assert.equal(r.beating_35_unmerged, false, 'and still alive inside the 40 s floor, at 35 s: ' + JSON.stringify(r));
assert.equal(r.quiet_unmerged, true, 'a quiet lock is dead whatever its round: ' + JSON.stringify(r));
assert.equal(r.quiet_merged, true, 'and a merged round is dead even with no branch: ' + JSON.stringify(r));
console.log('PASS a merged round dies one beat old and not before, and an unmerged one keeps its lock until two beats stop');
