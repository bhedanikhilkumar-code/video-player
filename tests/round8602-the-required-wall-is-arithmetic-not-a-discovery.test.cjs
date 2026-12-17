// Round 8602: a round of this shape needs about 120 s of wall and a lane's shell allows 105, so the round is killed after the merge
// and the branch and cleanup are dropped. The number comes from three measurements w2 took tonight - prepared-tree gate 21 s, 24
// guards about 30 s, the re-applied gate another 21 s - and it is the same arithmetic for every lane, so it is printed once at the
// start instead of being rediscovered by each round that loses the tail.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, json
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(json.dumps({
    'wall': m.REQUIRED_WALL,
    'at_105': m.wall_note(105),
    'at_118': m.wall_note(118),
    'at_120': m.wall_note(120),
    'at_240': m.wall_note(240),
}))
`;

const r = JSON.parse(execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'}).trim().split('\n').pop());

// 1. The number is the arithmetic, and it is 120 today.
assert.strictEqual(r.wall, 120, 'REQUIRED_WALL is ' + r.wall);

// 2. A 105 s call is told what it is short of, in numbers, and what it loses.
assert.ok(r.at_105.includes('105'), 'the note does not name the budget it has');
assert.ok(r.at_105.includes('120'), 'the note does not name the wall it needs');
assert.ok(/after the merge/i.test(r.at_105), 'the note does not say what gets dropped when the call dies after the merge');
console.log('PASS a 105 s call is told: ' + r.at_105.slice(0, 96) + '...');

// 3. w2's 118 s wrapper is still two seconds short, and says so.
assert.ok(r.at_118.length > 0, '118 s was treated as enough');

// 4. The case where it ACCEPTS: a call that meets the wall prints nothing at all.
assert.strictEqual(r.at_120, '', 'a 120 s call was still warned');
assert.strictEqual(r.at_240, '', 'a 240 s call was still warned');
console.log('PASS 120 s and 240 s calls print nothing, so the line only appears when it is true');
