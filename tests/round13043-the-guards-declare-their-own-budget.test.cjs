// Round 13043 (w2, desk): the two tooling guards declare a budget their own wall fits inside.
//
// round8545 and round8934 spawn scripts/land.py. 13037 gave the child a 300 s budget, but neither guard declared a budget for
// ITSELF, so the sweep judged them at its default - and round8545's probe measures 52.98 s alone and goes over 60 s inside a
// 47-guard sweep. That is how a round that touched scripts/land.py failed the sweep for the guard's own budget rather than for
// its change.
//
// The declaration is read the way the sweep reads it: a `// GUARD-BUDGET: <n> s` comment of its own in the leading comment
// block. The number is the measurement plus margin, not a round number.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FILES = {
  8545: path.join(ROOT, 'tests', 'round8545-a-resumed-landing-also-runs-mains-tooling.test.cjs'),
  8934: path.join(ROOT, 'tests', 'round8934-a-stack-lands-two-rounds-with-one-gate.test.cjs'),
};
// The sweep's own pattern (scripts/sweep-guards.py): a declaration comment at the start of a line.
const DECL = /^\/\/\s*GUARD-BUDGET:\s*([0-9]+(?:\.[0-9]+)?)\s*s/m;
const MEASURED_ALONE = 52.98;   // seconds, round8545's probe on this box
const FLOOR = 180;              // the measurement plus margin for a 47-guard sweep

for (const [round, file] of Object.entries(FILES)) {
  const src = fs.readFileSync(file, 'utf8');
  const m = DECL.exec(src);
  assert.ok(m, 'round' + round + ' declares no GUARD-BUDGET, so the sweep judges it at its default while the probe alone measures '
    + MEASURED_ALONE + ' s');
  const budget = Number(m[1]);
  assert.ok(budget >= FLOOR,
    'round' + round + ' declares ' + budget + ' s, which is under the ' + FLOOR + ' s a probe measuring ' + MEASURED_ALONE
    + ' s alone needs once the sweep is running 47 guards');
  assert.ok(budget > MEASURED_ALONE * 2,
    'round' + round + ' declares ' + budget + ' s, which is not margin over the ' + MEASURED_ALONE + ' s measurement');
}

console.log('PASS both tooling guards declare a budget their own probe fits inside');
