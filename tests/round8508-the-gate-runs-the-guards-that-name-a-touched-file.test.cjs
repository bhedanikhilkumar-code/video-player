// Round 8508 (worker 4), tooling: the landing gate runs the node guards that name a file the landing touches.
//
// Six of the 36 node guards that name index.html were red on main tonight and nothing ran them: the gate runs ci-static,
// not the round tests, so a guard that rots stays green as far as a landing can see. Running all 36 costs about 67 s,
// too much on top of a landing, and splitting pure-node from spawn halves does not help (36 s against 33 s). Selecting by
// touched file is proportional, and a guard over the budget is skipped by name rather than silently.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const run = (body) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys, subprocess\nsys.path.insert(0, "scripts")\nimport land\n' + body +
  '; print(json.dumps([len(ran), len(skipped), len(failed)]))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// A runner that passes, one that fails, and one that never finishes: the three outcomes the gate has to tell apart.
const R0 = 'class R: returncode = 0\n';
const R1 = 'class R: returncode = 1\n';
const callIt = (runner, files) => 'ran, skipped, failed = land.guards_naming(' + JSON.stringify(root) + ', ' +
  JSON.stringify(files) + ', budget=5.0, runner=' + runner + ')';

const okRun = run(R0 + callIt('lambda p: R()', ['index.html']));
assert.ok(okRun[0] >= 20, 'the guards that name index.html are found and run: ' + JSON.stringify(okRun));
const failRun = run(R1 + callIt('lambda p: R()', ['index.html']));
assert.equal(failRun[2], okRun[0], 'a failing runner marks every one of them failed: ' + JSON.stringify(failRun));
const slowRun = run('def runner(p): raise subprocess.TimeoutExpired("node", 5)\n' + callIt('runner', ['index.html']));
assert.equal(slowRun[1], okRun[0], 'a guard over the budget is recorded as skipped, not as passed: ' + JSON.stringify(slowRun));
assert.equal(slowRun[0], 0, 'with nothing counted as run: ' + JSON.stringify(slowRun));
const noneRun = run(R0 + callIt('lambda p: R()', ['docs/lane-notes/w4.md']));
assert.deepEqual(noneRun, [0, 0, 0], 'a landing that touches no page or script runs no guards: ' + JSON.stringify(noneRun));

const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// Round 8516: a guard that is slow for a real reason declares its own budget in itself, so the next reader does not
// have to find the message that explained it.
// Round 8533: the default is thirty seconds now. The sweep measured the slow tail topping out around ten, so a five second
// clock skipped every guard in the seven to ten second range and they never ran on a landing at all.
assert.equal(py('land.guard_budget("no budget here")'), 30.0, 'a guard with no declaration gets the default thirty seconds');
assert.equal(py('land.guard_budget("// GUARD-BUDGET: 12 s - two browser launches")'), 12.0, 'a declared budget is read');
assert.equal(py('land.guard_budget("// GUARD-BUDGET: 7.5 s")'), 7.5, 'including a fractional one');
const guard8501 = fs.readFileSync(path.join(root, 'tests', 'round8501-a-dirty-load-fails-before-any-test.test.cjs'), 'utf8');
// Round 8914: this pinned "GUARD-BUDGET: 12 s" and went red when that guard's own cost was re-measured at 20 s - the
// declaration moved, which is the thing the line exists to allow. What matters is that the guard declares a budget of its
// own, that the declaration says why, and that land.guard_budget reads that number rather than the default.
const declared = /GUARD-BUDGET: (\d+(?:\.\d+)?) s - \S/.exec(guard8501);
assert.ok(declared, 'and the slow guard in this repo declares its own, with the reason');
assert.equal(py('land.guard_budget(' + JSON.stringify(guard8501) + ')'), Number(declared[1]),
  'and the desk reads that declared budget rather than the default thirty seconds');

// The wiring: after the gate, before the plain page load, with an escape and a named skip.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(source, /guards_naming\(root, list\(args\.files\) \+ list\(args\.delete\)/, 'the gate calls it with the touched files');
assert.ok(source.indexOf('guards_naming(root, list(') < source.indexOf('smoke-load.cjs'),
  'and it runs before the plain page load');
// Round 8529: the skip line names the guard's own budget now, not a flat five seconds.
assert.match(source, /SKIPPED %s - killed at %\.1f s/, 'a skipped guard is named with the time it ran');
assert.match(source, /--no-guards/, 'and there is an escape');
console.log('round8508: the gate runs the guards that name a touched file, names the skips, and fails on a red one');
