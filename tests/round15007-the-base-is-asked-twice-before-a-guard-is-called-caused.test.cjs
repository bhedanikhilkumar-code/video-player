// GUARD-BUDGET: 90 s
// Round w13, from main and w8's 14995: a guard is red on the base only when the base really shows it, so the base is asked twice.
//
// The base pass ran a guard once, retried only when it failed, and kept the retry's answer. A guard that is red at the base and
// green on one lucky retry came back "passes on the base", and the landing was refused for breaking it.
// round3291-jump-toast-lang.browser.cjs is red at b9737ec5 on 2 of 2 runs and at 95193410 on 1 of 1 - and land.py named it as
// caused. The guard asks the pass directly, with a runner that fails once and then passes: the base must still be red.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const fx = fixtureRepo();
try {
  const harness = [
    'import importlib.util, sys',
    'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
    'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
    'base, rel = sys.argv[2], sys.argv[3]',
    'calls = {"n": 0}',
    'class Run:',
    '    def __init__(self, code, text=""):',
    '        self.returncode, self.stdout, self.stderr = code, text, text',
    'def runner(full):',
    // the base is red on its first run and green on its second: a flaky guard, not a fixed one
    '    calls["n"] += 1',
    '    if calls["n"] == 1:',
    '        return Run(1, "AssertionError: the jump toast carries no lang attribute")',
    '    return Run(0, "ok")',
    'red, unmeasured, killed = land.guards_failing_on_base(".", base, [rel], env=dict(__import__("os").environ),',
    '                                                    budget=30, runner=runner)',
    'print("RUNS %d" % calls["n"])',
    'print("RED %s" % (sorted((red or {}).keys()),))',
    ''
  ].join('\n');
  // the guard has to exist at the base for the pass to measure it
  const rel = 'tests/round3291-jump-toast-lang.browser.cjs';
  const exists = spawnSync('git', ['cat-file', '-e', 'HEAD:' + rel], { cwd: fx.dir });
  assert.equal(exists.status, 0, 'the guard this asks about must exist at the base: ' + rel);
  const run = spawnSync('python3', ['-c', harness, LAND, fx.head, rel], { cwd: fx.dir, encoding: 'utf8', timeout: 80000 });
  const said = String(run.stdout || '') + String(run.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-basered-said.txt'), said);
  const runs = Number((/RUNS (\d+)/.exec(said) || [])[1]);
  assert.ok(runs >= 2,
    'the base must be asked at least twice - one run is how a flaky guard was read as green on main: ' + said.slice(-900));
  assert.match(said, /RED \[.tests\/round3291-jump-toast-lang\.browser\.cjs./,
    'a guard that fails on the base and passes on a lucky retry is red on the base, and the landing must waive it rather than '
    + 'call it caused: ' + said.slice(-900));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a guard that fails on the base and passes on a retry is still red on the base');
