#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 14024 (w4), tooling: the page-load step has a timeout, so a hung load is a refusal and not a dead call.
//
// main's find, from w10's 13997: the load step printed "loading the tree once, with the page errors captured" and then sat for
// seventeen minutes until the sandbox restart ended the call. This drives land.run_smoke_load - the call both load sites now use -
// against real children: one that never returns, one that loads, and one that fails. A guard that only proves the timeout fires
// cannot tell a timeout from a step that has stopped running at all, so the ACCEPT case is here too.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile, time

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def repo(child_src):
    d = tempfile.mkdtemp(prefix='round-loadtimeout-')
    os.makedirs(os.path.join(d, 'scripts'), exist_ok=True)
    open(os.path.join(d, 'scripts', 'smoke-load.cjs'), 'w').write(child_src)
    return d

HANG = "console.log('SMOKE-START the page is loading');\nsetTimeout(function () {}, 60000);\n"
OK = "console.log('SMOKE-OK the page loaded and threw nothing');\nprocess.exit(0);\n"
BAD = "console.error('SMOKE-FAIL the page threw');\nprocess.exit(1);\n"

out = {'has_helper': hasattr(land, 'run_smoke_load')}
if out['has_helper']:
    env = dict(os.environ)
    d = repo(HANG)
    t0 = time.time()
    proc, hang = land.run_smoke_load(d, env, timeout=2)
    out['hang_seconds'] = round(time.time() - t0, 1)
    out['hang_proc'] = proc is None
    out['hang_output'] = hang or ''
    subprocess.run(['rm', '-rf', d])

    d = repo(OK)
    proc, hang = land.run_smoke_load(d, env, timeout=30)
    out['ok_rc'] = None if proc is None else proc.returncode
    out['ok_said'] = '' if proc is None else (proc.stdout or '') + (proc.stderr or '')
    out['ok_hang'] = hang
    subprocess.run(['rm', '-rf', d])

    d = repo(BAD)
    proc, hang = land.run_smoke_load(d, env, timeout=30)
    out['bad_rc'] = None if proc is None else proc.returncode
    subprocess.run(['rm', '-rf', d])
else:
    out.update({'hang_seconds': None, 'hang_proc': None, 'hang_output': None,
                'ok_rc': None, 'ok_said': None, 'ok_hang': None, 'bad_rc': None})
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
if (run.status !== 0) {
  console.log('FAIL the load step could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a load that never returns is stopped and reported as a hang', () => {
  assert.equal(r.has_helper, true, 'the landing runs the load step with no timeout at all');
  assert.equal(r.hang_proc, true, 'it returned a finished process for a child that never exits');
  assert.ok(r.hang_seconds < 15, 'it took ' + r.hang_seconds + ' s to give up, so the timeout is not the one it was handed');
  assert.match(r.hang_output, /SMOKE-START/, 'the output the child printed before the hang was thrown away: ' + JSON.stringify(r.hang_output));
});

check('a page that loads is left alone and says so', () => {
  assert.equal(r.ok_rc, 0, 'a clean load answered ' + r.ok_rc + ' instead of 0');
  assert.match(r.ok_said, /SMOKE-OK/, 'a clean load said ' + JSON.stringify(r.ok_said));
  assert.equal(r.ok_hang, null, 'a clean load was treated as a hang');
});

check('a page that fails is still a failure, not a hang', () => {
  assert.equal(r.bad_rc, 1, 'a failing load answered ' + r.bad_rc + ' instead of 1');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
