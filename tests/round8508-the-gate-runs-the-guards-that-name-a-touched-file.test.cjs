// Round 8508 (worker 4), tooling: the landing gate runs the node guards that name a file the landing touches.
//
// Six of the 36 node guards that name index.html were red on main tonight and nothing ran them: the gate runs ci-static,
// not the round tests, so a guard that rots stays green as far as a landing can see. Running all 36 costs about 67 s,
// too much on top of a landing, and splitting pure-node from spawn halves does not help (36 s against 33 s). Selecting by
// touched file is proportional, and a guard over the budget is named rather than silently passed (round 10809: it is
// named as a budget failure now, not as a skip - the assertions below say which).
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// Round 13340 (w17): guards_naming grew a refusal - when the sample a round would run does not fit the call that is
// left, it says so by name and stops rather than running anyway (round 13012's rule: a line that prints the number and
// runs anyway is how a call dies with nothing committed). A bare python3 has no call to fit, so this helper now gives it
// room to answer the question it is asking; the refusal itself gets its own assertion below.
const run = (body, extraEnv) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys, subprocess\nsys.path.insert(0, "scripts")\nimport land\n' + body +
  '; print(json.dumps([len(ran), len(skipped), len(failed)]))'],
  { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_CALL_BUDGET: '4000' }, extraEnv || {}) }).trim().split('\n').pop());

// A runner that passes, one that fails, and one that never finishes: the three outcomes the gate has to tell apart.
const R0 = 'class R: returncode = 0\n';
const R1 = 'class R: returncode = 1\n';
const callIt = (runner, files) => 'ran, skipped, failed = land.guards_naming(' + JSON.stringify(root) + ', ' +
  JSON.stringify(files) + ', budget=5.0, runner=' + runner + ')';

const okRun = run(R0 + callIt('lambda p: R()', ['index.html']));
// Round 15405 (w3-storage): this pinned "at least twenty ran", and that went red on main when the per-round sample
// cap landed (round w13: eight guards per round, and the guards whose own name mentions the touched file are never
// sampled away, so the run can be larger than the cap but never smaller). The claim was always that the guards which
// name index.html are found and run - so the bound is read from the gate's own cap instead of a number that goes
// stale the next time the cap moves, which is how this guard sat red on main and reported a false failure.
const okCap = JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; ' +
  'print(json.dumps(land.guard_sample_cap(["index.html"], [["index.html"]])))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.ok(okCap >= 1, 'the gate samples at least one guard for a touched page: ' + JSON.stringify(okCap));
assert.ok(okRun[0] >= okCap, 'the guards that name index.html are found and run: ' + JSON.stringify(okRun)
  + ' against the cap the gate sets, ' + okCap);
assert.ok(okRun[0] <= okCap + 8, 'and the sample stays inside that cap plus the guards it never samples away: '
  + JSON.stringify(okRun));
const failRun = run(R1 + callIt('lambda p: R()', ['index.html']));
assert.equal(failRun[2], okRun[0], 'a failing runner marks every one of them failed: ' + JSON.stringify(failRun));
const slowRun = run('def runner(p): raise subprocess.TimeoutExpired("node", 5)\n' + callIt('runner', ['index.html']));
// Round 12835 (w16): round 10809 reversed this deliberately. A guard killed at its budget used to be recorded as skipped
// by name; it is now retried alone and, if it still cannot finish, counted as a failure and reported as over budget -
// "the landing fails as a budget failure instead of recording a skip nobody reads". This guard asserted the old rule and
// has been red since, which is a sweep reporting a false failure rather than a hole. What still matters is that a guard
// that cannot finish is never counted as run, and never quietly disappears.
assert.equal(slowRun[1], 0, 'a guard killed at its budget is no longer filed as a skip: ' + JSON.stringify(slowRun));
assert.equal(slowRun[2], okRun[0], 'it is a failure the landing reports, so a hole cannot pass as green: ' + JSON.stringify(slowRun));
assert.equal(slowRun[0], 0, 'with nothing counted as run: ' + JSON.stringify(slowRun));
const noneRun = run(R0 + callIt('lambda p: R()', ['docs/lane-notes/w4.md']));

// Round 13340 (w17): and the refusal is a real outcome the gate can produce, not an exception nobody expects. With no
// room in the call, guards_naming names the guards it would have run and stops; a landing that reached this state would
// rather be told than lose its commit.
let refusal = '';
try {
  execFileSync('python3', ['-c',
    'import sys\nsys.path.insert(0, "scripts")\nimport land\nland.guards_naming(' + JSON.stringify(root) +
    ', ["index.html"], budget=5.0, runner=lambda p: None)'],
    { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_CALL_BUDGET: '1' }) });
} catch (e) {
  refusal = String(e.stdout || '') + String(e.stderr || '');
}
assert.match(refusal, /does not fit this call: \d+ guard\(s\) about to run/,
  'with no room in the call it names how many guards it would have run and refuses, instead of running anyway: '
  + JSON.stringify(refusal.slice(0, 300)));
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
// Round 11128: this pinned "before the first smoke-load.cjs in the file", and that stopped meaning what it said when the
// gate-only call began loading the tree too - that call runs before the guard block in the source and runs no guards at
// all, so the first occurrence is no longer the load the guards have to precede. What the claim is about is the FINISH
// call's load, which is the one under the "loading the tree once" line, and that is what is compared now.
const guardAt = source.indexOf('guards_naming(root, list(');
const finishLoadAt = source.indexOf("print('land: loading the tree once, with the page errors captured')");
assert.ok(guardAt > 0 && finishLoadAt > 0 && guardAt < finishLoadAt,
  'and it runs before the plain page load in the finish call');
// Round 11128: and the finish call loads the tree only when the gate call did not already load it, because the second
// load measured the same bytes and cost about 15 s of a tip that holds for about 25.
assert.match(source, /if smoke_from_gate:/, 'and the finish call skips that load when the gate report carries it');
// Round 8529: the skip line names the guard's own budget now, not a flat five seconds. Round 11108 renamed the line from
// SKIPPED to DID NOT RUN and this pinned the old wording, so it went red on main and stayed red: the claim is that a
// skipped guard is named with its own budget, and the wording is what the desk prints.
assert.match(source, /DID NOT RUN %s - killed at its %\.1f s budget/, 'a skipped guard is named with the time it ran');
assert.match(source, /--no-guards/, 'and there is an escape');
console.log('round8508: the gate runs the guards that name a touched file, names the skips, and fails on a red one');
