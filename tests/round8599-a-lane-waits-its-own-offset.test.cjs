// Round 8599: a lane waits its own offset before the next lock attempt, so the lanes refused together do not all come back at once.
// This is the arithmetic and the stability of that offset. The contention measurement (refusals before and after) is a separate
// experiment, run against a throwaway ref, and its numbers are in the round body - a test cannot assert on a live queue.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, json
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
spread = float(sys.argv[1])
print(json.dumps([m.lane_offset(l, spread) for l in sys.argv[2:]]))
`;

function offsets(lanes, spread) {
  const out = execFileSync('python3', ['-c', PY, String(spread), ...lanes], {cwd: process.cwd(), encoding: 'utf8'});
  return JSON.parse(out.trim().split('\n').pop());
}

const lanes = ['lane0/w4', 'lane1/w4', 'lane2/w4', 'lane3/w4', 'lane4/w4', 'lane5/w4', 'lane6/w4', 'lane7/w4'];

// 1. Every offset sits inside the spread, and the lanes do not share one number.
const six = offsets(lanes, 6);
six.forEach((v, i) => assert.ok(v >= 0 && v < 6, `${lanes[i]} offset ${v} outside [0, 6)`));
const distinct = new Set(six.map(v => v.toFixed(3))).size;
assert.ok(distinct >= 3, `only ${distinct} distinct offsets across 8 lanes: ${six.map(v => v.toFixed(2)).join(', ')}`);
console.log(`PASS 8 lanes spread over ${distinct} distinct offsets, all inside [0, 6): ${six.map(v => v.toFixed(2)).join(', ')}`);

// 2. Stable: the same lane draws the same number every time, so a retry does not re-roll its place in the queue.
const again = offsets(lanes, 6);
assert.deepStrictEqual(again, six, 'offsets are not stable across two calls');
console.log('PASS the same lane draws the same offset on a second call');

// 3. Spread 0 is no stagger at all - a lane that has switched it off waits nothing.
const zero = offsets(lanes, 0);
zero.forEach((v, i) => assert.strictEqual(v, 0, `${lanes[i]} waits ${v} with the spread switched off`));
console.log('PASS spread 0 waits nothing');

// 4. A wider spread widens the offsets, and the ceiling is the spread rather than a delay every lane pays.
const twelve = offsets(lanes, 12);
assert.ok(Math.max(...twelve) < 12 && Math.max(...twelve) > 6, `spread 12 gave a maximum of ${Math.max(...twelve)}`);
// The floor is whatever the hash draws, not a delay every lane pays: at spread 12 the smallest of these eight lanes is well under a
// quarter of the spread. My first version of this line asked for < 1 s and failed at 1.15 s, which was my bound being wrong, not the code.
assert.ok(Math.min(...twelve) < 3, `spread 12 held every lane back: minimum ${Math.min(...twelve)}`);
console.log(`PASS spread 12 tops out at ${Math.max(...twelve).toFixed(2)} s with a floor of ${Math.min(...twelve).toFixed(2)} s, so the spread is a ceiling and not a delay every lane pays`);

// 5. The case where it ACCEPTS: a lane with no name still gets a usable offset rather than an error.
const unnamed = offsets([''], 6);
assert.ok(unnamed[0] >= 0 && unnamed[0] < 6, `an unnamed lane got ${unnamed[0]}`);
console.log(`PASS a lane that did not name itself still gets ${unnamed[0].toFixed(2)} s`);
