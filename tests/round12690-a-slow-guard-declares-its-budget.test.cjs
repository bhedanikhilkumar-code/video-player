// Round 12690 (w4): a guard that is slow for a real reason declares its own budget, and the sweep reads that declaration.
//
// land.py gives every guard 30 s unless the guard says otherwise in itself (GUARD-BUDGET in the file). round8994 drives two
// whole landings as subprocesses, so it takes about 46 s - over the default, and a guard over its budget is a hole, not a
// pass. It is in the named set for any round that touches scripts/land.py, so it is never sampled away: every land.py round
// aborted in the sweep at "a guard that names a touched file could not finish inside the budget it declares for itself".
//
// This drives land.py's own reader on the real file, so it proves the thing the sweep does rather than a restatement of it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const budgetOf = (file) => execFileSync('python3', ['-c', [
  'import importlib.util, io, sys',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'print(m.guard_budget(io.open(sys.argv[1], encoding="utf-8").read()))',
].join('\n'), file], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }).trim();

// 1. the slow guard says what it needs, and it is more than the default
const slow = budgetOf(path.join(ROOT, 'tests', 'round8994-a-split-landing-proves-it-commits-the-gated-tree.test.cjs'));
assert.ok(Number(slow) >= 60, 'round8994 drives two landings and must declare a budget above the default, got ' + slow);

// 2. a guard that declares nothing still gets the default, so the declaration is a choice and not a new floor.
// The source is written here rather than named from the tree: this assertion used to read tests/round11315, and that file
// grew a GUARD-BUDGET line of its own - so the guard failed over a declaration it was never about. A named file can grow a
// declaration; a string in this file cannot.
const budgetOfSource = (text) => execFileSync('python3', ['-c', [
  'import importlib.util, sys',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'print(m.guard_budget(sys.stdin.read()))',
].join('\n')], { cwd: ROOT, input: text, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }).trim();

const plain = budgetOfSource('// a guard that declares nothing\nconsole.log("nothing");\n');
assert.equal(Number(plain), 30, 'a guard that declares no budget keeps the default of 30 s, got ' + plain);

// and the same reader still reads a declaration, so the default is not being pinned against a reader that ignores them
const declared = budgetOfSource('// GUARD-BUDGET: 65 s - a fixture that declares one\nconsole.log("nothing");\n');
assert.equal(Number(declared), 65, 'a guard that declares 65 s reads back as 65, got ' + declared);

console.log('round 12690: the slow guard declares a budget above the default, a guard that declares nothing keeps 30 s, ' +
  'and one that declares 65 s reads back as 65');
