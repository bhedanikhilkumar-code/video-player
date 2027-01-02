#!/usr/bin/env node
// GUARD-BUDGET: 60
// Round 17533 (w4), tooling: a page load whose child leaves a grandchild holding the pipes is killed as a group, in the time
// it was handed, and its output is kept.
//
// main's find, from w10's 13997: the load step printed its line and sat for seventeen minutes. subprocess.run kills only the
// direct child; smoke-load.cjs is node with a browser under it, the grandchild keeps the inherited stdout/stderr pipes open,
// and the post-timeout read then waits for an EOF that never comes. Guard 14024 pins the plain hang; this one pins the shape
// that actually hung, and it checks the group is gone afterwards rather than left on the box. The ACCEPT cases are here too:
// a page that loads must still be left alone, and a page that fails must still be a failure and not a hang.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');
const MARKER = 'roundloadkill17533';

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile, time

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

MARKER = sys.argv[2]

def repo(child_src):
    d = tempfile.mkdtemp(prefix='round-killgroup-')
    os.makedirs(os.path.join(d, 'scripts'), exist_ok=True)
    open(os.path.join(d, 'scripts', 'smoke-load.cjs'), 'w').write(child_src)
    return d

# The shape that hung: the guard is alive, and so is a grandchild that inherited its stdout and stderr.
GRANDCHILD = ("const { spawn } = require('node:child_process');\n"
              "console.log('SMOKE-START the page is loading');\n"
              "spawn(process.execPath, ['-e', 'setTimeout(function(){}, 600000) // " + MARKER + "'], { stdio: 'inherit' });\n"
              "setTimeout(function () {}, 600000);\n")
OK = "console.log('SMOKE-OK the page loaded and threw nothing');\nprocess.exit(0);\n"
BAD = "console.error('SMOKE-FAIL the page threw');\nprocess.exit(1);\n"

def survivors():
    out = subprocess.run(['pgrep', '-fa', MARKER], capture_output=True, text=True).stdout
    return [l for l in out.splitlines() if 'pgrep' not in l and 'round-killgroup' not in l]

out = {'has_helper': hasattr(land, 'run_smoke_load')}
env = dict(os.environ)
d = repo(GRANDCHILD)
t0 = time.time()
proc, hang = land.run_smoke_load(d, env, timeout=2)
out['hang_seconds'] = round(time.time() - t0, 1)
out['hang_proc'] = proc is None
out['hang_output'] = hang or ''
out['survivors'] = survivors()
subprocess.run(['rm', '-rf', d])

d = repo(OK)
proc, hang = land.run_smoke_load(d, env, timeout=30)
out['ok_rc'] = None if proc is None else proc.returncode
out['ok_said'] = '' if proc is None else (proc.stdout or '') + (proc.stderr or '')
subprocess.run(['rm', '-rf', d])

d = repo(BAD)
proc, hang = land.run_smoke_load(d, env, timeout=30)
out['bad_rc'] = None if proc is None else proc.returncode
subprocess.run(['rm', '-rf', d])
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND, MARKER], { cwd: ROOT, encoding: 'utf8', timeout: 180000 });
if (run.status !== 0) {
  console.log('FAIL the load step could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a load whose grandchild holds the pipes is killed as a group, inside its own clock', () => {
  assert.equal(r.has_helper, true, 'the landing has no load helper to drive');
  assert.equal(r.hang_proc, true, 'it returned a finished process for a load that never returns');
  assert.ok(r.hang_seconds < 15, 'it took ' + r.hang_seconds + ' s to give up, so the timeout is not the one it was handed');
  assert.match(r.hang_output, /SMOKE-START/, 'the output the child printed before the hang was thrown away: ' + JSON.stringify(r.hang_output));
  assert.deepEqual(r.survivors, [], 'the killed load left its grandchild on the box: ' + JSON.stringify(r.survivors));
});

check('a page that loads is left alone and says so', () => {
  assert.equal(r.ok_rc, 0, 'a clean load answered ' + r.ok_rc + ' instead of 0');
  assert.match(r.ok_said, /SMOKE-OK/, 'a clean load said ' + JSON.stringify(r.ok_said));
});

check('a page that fails is still a failure, not a hang', () => {
  assert.equal(r.bad_rc, 1, 'a failing load answered ' + r.bad_rc + ' instead of 1');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
