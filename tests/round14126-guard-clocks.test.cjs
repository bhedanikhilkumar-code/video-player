#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 14126 (w4), tooling: two guards that could not see the thing they measured, and the runner that reads one of them.
//
// 13502 drives a fetch that cannot reach origin and asserts it stops on its own clock. It set VP_API_TIMEOUT only, and the fetch
// has had its own clock since round 13725 (VP_GIT_TIMEOUT, 90 s), so the guard waited out 90 s while asserting "under 20" - a red
// that measured the guard's own configuration, not the code. 13953 imports the python server, which needs flask, and flask is not
// installed on a runner: it died with a traceback instead of the sentence the runner turns into a skip.
//
// This drives all three real paths: the 13502 guard with no VP_GIT_TIMEOUT in its environment (it must set its own clock), the
// 13953 driver (it must say the sentence and stop, not traceback), and the runner's environment_skip (it must map that sentence to
// a reason, and must not map an unrelated one).
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const G13502 = path.join(ROOT, 'tests', 'round13502-a-killed-fetch-kills-the-helper-by-its-url.test.cjs');
const G13953 = path.join(ROOT, 'tests', 'round13953-a-fourth-download-waits-its-turn_test.py');
const CIR = path.join(ROOT, 'scripts', 'ci-regressions.py');

// A. The fetch guard sets the clock it measures: with VP_GIT_TIMEOUT absent from the environment it must still finish fast.
const env = Object.assign({}, process.env);
delete env.VP_GIT_TIMEOUT;
const a = spawnSync('node', [G13502], { cwd: ROOT, encoding: 'utf8', env, timeout: 40000 });
assert.equal(a.error && a.error.code, undefined,
  'the 13502 guard did not finish inside 40 s with VP_GIT_TIMEOUT unset: it is still waiting on a clock it did not set');
assert.equal(a.status, 0, 'the 13502 guard failed: ' + ((a.stdout || '') + (a.stderr || '')).slice(-400));

// B. The flask guard says why it cannot run, in the sentence the runner already knows.
const b = spawnSync('python3', [G13953], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
const said = (b.stdout || '') + (b.stderr || '');
assert.notEqual(b.status, 0, 'a guard that cannot import the server reported success');
assert.ok(/flask is not loadable/.test(said), 'the flask guard did not say why it could not run: ' + said.slice(-300));
assert.ok(!/Traceback/.test(said), 'the flask guard still dies with a traceback: ' + said.slice(-300));

// C. The runner reads that sentence as a skip with its reason, and leaves an unrelated sentence alone.
const DRIVER = String.raw`
import importlib.util, json, sys
sys.argv = ['ci-regressions.py', 'node', '--list']
spec = importlib.util.spec_from_file_location('cir', sys.argv[0] and sys.argv[2] or 'cir', sys.argv[3])
`;
const c = spawnSync('python3', ['-c', `
import importlib.util, json, sys
sys.argv = ['ci-regressions.py', 'node', '--list']
spec = importlib.util.spec_from_file_location('cir', ${JSON.stringify(CIR)})
m = importlib.util.module_from_spec(spec)
try:
    spec.loader.exec_module(m)
except SystemExit:
    pass
print(json.dumps({
    'flask': m.environment_skip('flask is not loadable on this box (No module named flask), so the download queue cannot be driven here'),
    'other': m.environment_skip('nothing to do with any of this'),
}))
`], { encoding: 'utf8', timeout: 30000 });
let verdict;
try { verdict = JSON.parse((c.stdout || '').trim().split('\n').pop()); } catch (e) {
  console.error('the runner could not be read:\n' + (c.stdout || '') + (c.stderr || ''));
  process.exit(1);
}
assert.equal(verdict.flask, 'flask is not installed on a runner', 'the runner does not read the flask sentence as a skip: ' + JSON.stringify(verdict.flask));
assert.equal(verdict.other, null, 'the runner turned an unrelated sentence into a skip: ' + JSON.stringify(verdict.other));

console.log('PASS the fetch guard sets the clock it measures and finishes on it');
console.log('PASS the flask guard says why it cannot run instead of tracing back');
console.log('PASS the runner reads that sentence as a skip and leaves an unrelated one alone');
