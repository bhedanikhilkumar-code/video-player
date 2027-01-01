// GUARD-BUDGET: 15 s - it imports land.py and calls one function with a table of titles.
//
// Round 12994 (w4): the lane is named once.
//
// `_lane` was computed inline at the claim site - --lane, then "(wN)" in the title, then the branch - and answered again,
// differently, where a stack claims its numbers. One landing could therefore write w3-storage and w3/round12930 for the
// same round: eight rounds on main carry both spellings. The collapse in 12945 made that harmless; one function makes it
// impossible.
//
// This drives the real function with the lane shapes this desk actually writes, and holds the case that matters most: a
// title whose parenthetical is a lane the old reader did not recognise must be read as that lane, not fall through to the
// branch and spell the same lane a second way. It has to fail on the tree before the change, where landing_lane does not
// exist.
//
// The ACCEPT case is the regression that would make this round worse than the bug: where the old expression worked - the
// plain "(w4)" - the new function must return exactly what the old one returned.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import importlib.util, json, os, re, sys, types

root = sys.argv[1]
spec = importlib.util.spec_from_file_location('landmod', os.path.join(root, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def args(lane=None, branch='w4/round-99999'):
    return types.SimpleNamespace(lane=lane, branch=branch)

cases = {
    'named':            land.landing_lane(args(lane='w4'), 'Round 1 (w7): x'),
    'plain':            land.landing_lane(args(), 'Round 1 (w4): x'),
    'storage':          land.landing_lane(args(), 'Round 12930 (w3-storage): the undo affordance'),
    'branch_spelling':  land.landing_lane(args(), 'Round 12930 (w3/round12930): the undo affordance'),
    'chip':             land.landing_lane(args(), 'Round 12922 (w8-12922-chip-note): the chip'),
    'none':             land.landing_lane(args(), 'Round 1: no lane named'),
    'not_a_lane':       land.landing_lane(args(), 'Round 1 (from main): a title with a parenthetical that is not a lane'),
    'fix':              land.landing_lane(args(), 'Round 13000 (fix): a title whose parenthetical is a word'),
    'guard':            land.landing_lane(args(), 'Round 13000 (guard): a title whose parenthetical is a word'),
    'worker':           land.landing_lane(args(), 'Round 13000 (worker 8): a title whose parenthetical names a worker'),
}
# what the old inline expression returned, recomputed here so the regression is measured rather than remembered
def old(title, lane=None, branch='w4/round-99999'):
    return lane or (re.search(r'\((w\d+)\)', title).group(1) if re.search(r'\((w\d+)\)', title) else branch)
cases['storage_other_branch'] = land.landing_lane(args(branch='w9/round-1'), 'Round 12930 (w3-storage): the undo affordance')
cases['old_plain'] = old('Round 1 (w4): x')
cases['old_storage'] = old('Round 12930 (w3-storage): the undo affordance')
print(json.dumps(cases))
`;

const run = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8', timeout: 12000 });
assert.equal(run.status, 0, 'land.py named the lane: ' + (run.stderr || '').slice(-600));
const out = JSON.parse(run.stdout.trim().split('\n').pop());

// --lane wins over everything
assert.equal(out.named, 'w4', 'a named lane is the lane: ' + JSON.stringify(out.named));
// the shapes this desk writes are all read as lanes
assert.equal(out.plain, 'w4');
assert.equal(out.storage, 'w3-storage',
  'a lane with a word in it is read as a lane, not left to the branch: ' + JSON.stringify(out.storage));
assert.equal(out.branch_spelling, 'w3/round12930',
  'a lane with a slash is read as a lane: ' + JSON.stringify(out.branch_spelling));
assert.equal(out.chip, 'w8-12922-chip-note',
  'a lane with a suffix is read as a lane: ' + JSON.stringify(out.chip));
// and the cases where the branch is the right answer still get it
assert.equal(out.none, 'w4/round-99999', 'a title that names no lane falls through to the branch');
assert.equal(out.not_a_lane, 'w4/round-99999', 'a parenthetical that is not a lane falls through to the branch');
assert.equal(out.fix, 'w4/round-99999',
  'a parenthetical that is a word, not a lane, does not become a lane called fix: ' + JSON.stringify(out.fix));
assert.equal(out.guard, 'w4/round-99999',
  'nor one called guard: ' + JSON.stringify(out.guard));
assert.equal(out.worker, 'w4/round-99999',
  'nor one called worker 8: ' + JSON.stringify(out.worker));

// ACCEPT: no regression where the old expression already worked
assert.equal(out.plain, out.old_plain, 'the plain shape returns what it always returned');
// and the duplicate is impossible now: two spellings of one landing name one lane
// Round 17386 (w13): this compared out.storage with itself, so it was true whatever land.py answered - the one line
// written to prove "named once" proved nothing. The same title is read again under a different branch: the lane it
// names must not move, which is the duplicate this round removed.
assert.equal(out.storage, out.storage_other_branch,
  'the same title names the same lane whatever branch the landing is on: ' + JSON.stringify([out.storage, out.storage_other_branch]));

console.log('round 12994: the lane is named once, every lane shape this desk writes is read, and the plain shape is unchanged');
