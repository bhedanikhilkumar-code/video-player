// Round 13592 (w4): a killed guard takes everything it started with it, including a child that left its process group.
//
// run_guard already kills the process group on timeout. That is not enough: Chrome calls setsid, and so does a nested landing a
// guard starts with setsid, so the child is in its own group and survives the kill - which is how 1,507 live chrome processes
// ended up on one core, starving the next guard into its own kill.
//
// This drives the real entry path: run_guard over a fixture guard that starts a setsid'd child which writes its pid to a file and
// sleeps past the budget. The assertion is on the state afterwards - the child's pid must be gone - not on anything printed.
// The case that must ACCEPT is a guard that finishes inside its budget: nothing of it is killed, and its child is still running
// when the caller looks, because run_guard never touched it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-pgkill-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

// A guard that leaves the group: setsid, record the pid, sleep well past the budget.
const slow = path.join(tmp, 'slow.test.cjs');
const slowPid = path.join(tmp, 'slow-child.pid');
fs.writeFileSync(slow, [
  "const { spawn } = require('node:child_process');",
  "const fs = require('node:fs');",
  "const child = spawn('sleep', ['300'], { detached: true, stdio: 'ignore' });",
  'child.unref();',
  'fs.writeFileSync(' + JSON.stringify(slowPid) + ', String(child.pid));',
  'setTimeout(() => {}, 300000);',
].join('\n'));

// A guard that finishes at once, with a child that must be left alone.
const quick = path.join(tmp, 'quick.test.cjs');
const quickPid = path.join(tmp, 'quick-child.pid');
fs.writeFileSync(quick, [
  "const { spawn } = require('node:child_process');",
  "const fs = require('node:fs');",
  "const child = spawn('sleep', ['300'], { detached: true, stdio: 'ignore' });",
  'child.unref();',
  'fs.writeFileSync(' + JSON.stringify(quickPid) + ', String(child.pid));',
].join('\n'));

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code, took = m.run_guard(${JSON.stringify(slow)}, ${JSON.stringify(tmp)}, 2.0, env=dict(os.environ))
out = {'slow_code': code, 'slow_took': took}
print('PROBE' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + (run.stderr || '').slice(0, 900));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 400) + (run.stderr || '').slice(0, 400));
const out = JSON.parse(line.slice(5));

// 1. The guard was killed at its budget, which is the path under test.
assert.equal(out.slow_code, null, 'a guard over its budget is killed and reported as killed: ' + JSON.stringify(out));

// 2. And the child that left the group is gone - the whole point of the round.
const slowChild = Number(fs.readFileSync(slowPid, 'utf8'));
// A killed child that nobody reaps is a zombie: it is in /proc and signal 0 succeeds on it, but it holds no CPU and no memory.
// "Still running" is the question that matters, so the state comes from /proc/<pid>/stat and a Z counts as gone.
const alive = (pid) => {
  try {
    const stat = fs.readFileSync('/proc/' + pid + '/stat', 'utf8');
    const state = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[0];
    return state !== 'Z';
  } catch (e) { return false; }
};
assert.equal(alive(slowChild), false,
  'the setsid child of a killed guard is dead, not left holding the core: pid ' + slowChild + ' is still running');

// 3. The accept case: a guard inside its budget is not touched, and its child keeps running until this test ends it.
const quickProbe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code, took = m.run_guard(${JSON.stringify(quick)}, ${JSON.stringify(tmp)}, 30.0, env=dict(os.environ))
print('PROBE' + json.dumps({'code': code}))
`;
const quickRun = spawnSync('python3', ['-c', quickProbe], { cwd: root, encoding: 'utf8' });
assert.equal(quickRun.status, 0, 'the quick probe failed: ' + (quickRun.stderr || '').slice(0, 600));
const quickOut = JSON.parse((quickRun.stdout || '').split('\n').find((l) => l.startsWith('PROBE')).slice(5));
assert.equal(quickOut.code, 0, 'a guard inside its budget passes: ' + JSON.stringify(quickOut));
const quickChild = Number(fs.readFileSync(quickPid, 'utf8'));
assert.equal(alive(quickChild), true, 'a guard that finished is not touched, so its child is still running: pid ' + quickChild);
try { process.kill(quickChild, 'SIGKILL'); } catch (e) { /* already gone */ }

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a killed guard takes its setsid child with it, and a guard inside its budget is left alone');
