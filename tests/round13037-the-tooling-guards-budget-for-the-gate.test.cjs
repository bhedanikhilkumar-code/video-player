// Round 13037 (w2, desk): the two landing-tooling guards budget for the gate they run.
//
// round8545 and round8934 both spawn scripts/land.py, and neither named VP_CALL_BUDGET - so each inherited land.py's own default
// of 105 s. A prepared-tree gate on a loaded 1-CPU box has measured 100 s on its own tonight, and round8545 measured 52.98 s
// alone, which is what made a 60 s wall look sufficient. Under the sweep both can die of the budget rather than of the thing
// they test, and any round that touches scripts/land.py fails the sweep for a reason that has nothing to do with its change.
//
// The guard holds both files to the budget they hand their child, and holds 8545's wall above that budget: a parent that kills
// the child sooner than the child's own budget can never see the child's verdict.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FILES = {
  8545: path.join(ROOT, 'tests', 'round8545-a-resumed-landing-also-runs-mains-tooling.test.cjs'),
  8934: path.join(ROOT, 'tests', 'round8934-a-stack-lands-two-rounds-with-one-gate.test.cjs'),
};
const FLOOR = 300;

const read = (p) => fs.readFileSync(p, 'utf8');

for (const [round, file] of Object.entries(FILES)) {
  const src = read(file);
  assert.ok(/scripts['"],\s*['"]land\.py/.test(src) || /scripts\/land\.py/.test(src),
    'round' + round + ' no longer spawns scripts/land.py, so this guard is looking at the wrong file');

  const named = [...src.matchAll(/VP_CALL_BUDGET['"]?\s*[:=]\s*['"]?(\d+)/g)].map((m) => Number(m[1]));
  assert.ok(named.length > 0,
    'round' + round + ' spawns land.py without naming VP_CALL_BUDGET, so the probe runs on land.py\'s 105 s default while a prepared-tree gate alone has measured 100 s');
  const budget = Math.max(...named);
  assert.ok(budget >= FLOOR,
    'round' + round + ' gives its child ' + budget + ' s, which is under the ' + FLOOR + ' s floor a browser-tree landing needs');
}

// 8545 also holds the child in a spawnSync wall: it has to outlast the child's own budget, or the parent kills the probe before
// the probe can answer.
const wall = [...read(FILES[8545]).matchAll(/timeout:\s*(\d+)/g)].map((m) => Number(m[1]));
assert.ok(wall.length > 0, 'round8545 no longer sets a spawnSync timeout, so a hung probe would hang the sweep');
const widest = Math.max(...wall);
assert.ok(widest >= 180000,
  'round8545 kills its probe after ' + widest + ' ms, which is the 60 s wall that made 52.98 s alone look sufficient - it has to outlast the child\'s budget');

console.log('PASS both tooling guards budget their land.py probe and 8545 waits longer than it');
