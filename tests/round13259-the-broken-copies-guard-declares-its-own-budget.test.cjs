// Round 13259 (w4): the broken-copies guard declared nothing, so land.py gave it the 30 s default, killed it at 30 s on
// every bundle landing that sampled it, and re-ran it alone for another 30 s - 60 s of a 120 s call, which is how a
// landing lost its window. It declares 65 s now, and this guard keeps that honest through land.guard_budget, the reader
// the sampler itself uses, rather than through a copy of its pattern.
//
// It is shown failing first: a guard that declares nothing is handed the default, and the default sits under this guard's
// own measured cost - that is the hole. The accepting half is the guard on disk, read back through the same reader.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const GUARD = path.join(__dirname, 'round11221-the-broken-copies-clear-in-one-action.browser.cjs');
const MEASURED = 32.5; // seconds alone on a quiet box at d3be6882, through land.run_guard
const DEFAULT = 30;

function landBudget(text) {
  // land.guard_budget is the function the sampler decides with. Ask it; do not restate its pattern.
  const py = 'import sys; sys.path.insert(0, "scripts"); import land; print(land.guard_budget(sys.stdin.read()))';
  const out = execFileSync('python3', ['-c', py], { cwd: ROOT, input: text, encoding: 'utf8' });
  return Number(out.trim());
}

// 1. the hole, first: no declaration means the default, and the default is under this guard's own cost
const bare = '// a guard that declares nothing\nconsole.log("nothing");\n';
const bareBudget = landBudget(bare);
assert.equal(bareBudget, DEFAULT, 'a guard with no declaration must get land.py\'s ' + DEFAULT + ' s default, got ' + bareBudget);
assert.ok(bareBudget < MEASURED, 'the default must sit under this guard\'s measured ' + MEASURED + ' s, or there is no hole to fix');

// 2. the declaration on disk: it parses through the same reader and clears the measurement with room for a loaded run
const declared = landBudget(fs.readFileSync(GUARD, 'utf8'));
assert.ok(declared > DEFAULT, 'the broken-copies guard still declares nothing (land.guard_budget returned ' + declared + '), so land.py keeps killing it at ' + DEFAULT + ' s');
assert.ok(declared >= MEASURED + 10, 'the broken-copies guard declares ' + declared + ' s against ' + MEASURED + ' s measured alone; the room above the measurement is for the loaded run a sample gives it');

console.log('ok the broken-copies guard declares ' + declared + ' s through land.guard_budget, against ' + MEASURED + ' s measured alone; a bare guard gets ' + bareBudget + ' s');
