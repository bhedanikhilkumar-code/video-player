// Round 8581 (worker 4, from main through w2's read of the source). 8580 gave the gate a --ref, and a second copy of the same
// command sat in a `run_gate` function that never passed it - dead code, but a lane reading land.py could not tell which of the two
// its round went through, and w2 named the race as still present because of it. One gate, one place: the copy is gone, and this
// keeps the count at one so a future change cannot fix one call site and miss another.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'land.py'), 'utf8').split('\n');

// The command itself, in code. The usage comment above mentions the script by name, so only a line that runs it counts.
const runs = src.map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.includes("'scripts/prepush-check.sh'"));
assert.equal(runs.length, 1, 'the gate command is built in exactly one place: ' + JSON.stringify(runs.map((r) => r.n)));

const at = runs[0].n;
const gateTree = src.findIndex((l) => l.startsWith('def gate_tree(')) + 1;
const nextDef = src.findIndex((l, i) => i + 1 > gateTree && l.startsWith('def ')) + 1;
assert.ok(gateTree > 0, 'gate_tree exists');
assert.ok(at > gateTree && at < nextDef, 'and the one place is inside gate_tree: line ' + at + ' in ' + gateTree + '..' + nextDef);

// The ref reaches the command, and it is passed where the tree was prepared on a base that main may have moved past.
const cmd = src.slice(at - 3, at + 4).join('\n');
assert.match(cmd, /\['--ref', ref\] if ref else \[\]/, 'the command takes the ref when one is given');
// Round 11128: this pinned the call's whole argument list, so it went red when the call gained a timeout= share in a
// later round - the claim is that the prepared tree passes its own base as the ref, not what else the call carries.
// Round 13549 (w4): re-pinned to the claim, not the argument list. The patches now travel through gate_patches(args) and the call
// carries a timeout share, which is the same lesson round 11128 already recorded for this guard: what it asserts is that the
// prepared tree is gated with its own base as the ref.
assert.match(src.join('\n'), /gate_tree\(root, args\.base, flags, [^,]+, env, 'the prepared tree', ref=args\.base\b/,
  'and the prepared tree is gated against the base it was built from');

// The dead copy stays dead: no second function building the same command.
assert.equal(src.filter((l) => l.includes('def run_gate(')).length, 0, 'no second gate function');

console.log('round8581: the gate command is built in one place, inside gate_tree, and the prepared tree passes its own base');
