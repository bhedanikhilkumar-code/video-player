#!/usr/bin/env node
// Round 8519 (worker 4). `land.py` prints "run python3 scripts/sweep-guards.py to see them all" when a guard that names
// a touched file is already red on the base. The script was not in the tree, so that sentence pointed at nothing. This
// is the check that the sweep does what the sentence promises: it runs the guards, names the red one, and exits red.
//
// It runs against a fixture tree rather than this one, because the point is the sweep's own behaviour - a sweep over
// this tree would either pass because everything passes or fail for another lane's rot, and neither says anything
// about the sweep.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');
assert.ok(fs.existsSync(sweep), 'the script land.py tells lanes to run exists');

const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-'));
fs.mkdirSync(path.join(tree, 'tests'));
const write = (name, body) => fs.writeFileSync(path.join(tree, 'tests', name), body);
write('a-passes.test.cjs', 'console.log("passes");\n');
write('b-is-red.test.cjs', 'console.error("the guard itself says no");\nprocess.exit(3);\n');
write('c-is-slow.test.cjs', '// GUARD-BUDGET: 0.1 s - the fixture declares a budget it will miss on purpose\n'
  + 'const end = Date.now() + 400; while (Date.now() < end) {}\nconsole.log("slow but fine");\n');
write('d-browser.browser.cjs', 'console.log("needs a browser");\n');

const run = spawnSync('python3', [sweep, '--root', tree, '--quiet'], { encoding: 'utf8' });
const out = run.stdout + run.stderr;

assert.equal(run.status, 1, 'a tree with a red guard makes the sweep exit non-zero');
assert.match(out, /3 guard\(s\) ran - 1 fine, 1 over budget, 1 RED/, 'the counts name each class');
assert.match(out, /sweep: RED   tests\/b-is-red\.test\.cjs exit 3: the guard itself says no/,
  'the red guard is named with its own last line, not just a count');
assert.match(out, /sweep: slow  tests\/c-is-slow\.test\.cjs [0-9.]+s over a 0\.1s budget/,
  'a guard that declares its own budget is measured against that budget, not the default five seconds');
// Round 13544 (w4): re-pinned to what the sweep does now. It no longer names browser guards as not run - it runs a slice of them each
// cycle and says which slice, which is the stronger behaviour the old assertion was reaching for. The assertion is that the
// browser guard is accounted for on its own line, by class and by slice, and is not folded into the fine count.
assert.match(out, /sweep: browser guards - 1 exist, 1 ran \(slice 1 of 1, guards 1\.\.1\), 0 left in this cycle, 0 RED/,
  'the browser guard is accounted for on its own line, with the slice it ran: ' + JSON.stringify(out.slice(-700)));

// And the accepting case: a tree where everything passes exits 0, so a green sweep is not a red one with quiet output.
fs.unlinkSync(path.join(tree, 'tests', 'b-is-red.test.cjs'));
fs.unlinkSync(path.join(tree, 'tests', 'c-is-slow.test.cjs'));
const green = spawnSync('python3', [sweep, '--root', tree, '--quiet'], { encoding: 'utf8' });
assert.equal(green.status, 0, 'a tree where every guard passes exits zero');
assert.match(green.stdout + green.stderr, /1 guard\(s\) ran - 1 fine, 0 over budget, 0 RED/, 'and says so');

// --only narrows to one guard, which is what a lane uses while fixing one of them.
const one = spawnSync('python3', [sweep, '--root', tree, '--only', 'a-passes', '--json'], { encoding: 'utf8' });
assert.equal(one.status, 0, '--only on a passing guard exits zero');
assert.equal(JSON.parse(one.stdout).ran, 1, 'and ran exactly one guard');

fs.rmSync(tree, { recursive: true, force: true });
console.log('round8519: the sweep runs the guards, names the red one and its cost, and exits red when one is red');
