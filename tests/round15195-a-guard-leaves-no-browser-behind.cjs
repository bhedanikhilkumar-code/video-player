// GUARD-BUDGET: 60 s
// Round w13, from main and a box with 1,540 zombie chrome: a guard that has ended leaves nothing behind.
//
// run_guard starts a guard in its own session and kills the group when it runs over, but not when it ends - on a pass or a
// plain failure - and the pool's runner had no session of its own at all. A browser a guard left open stayed running; on one
// box that came to 1,540 zombie chrome, load 3.7-5.9, and every page.goto timing out, which stops landings.
//
// The guard runs a child that starts a detached sleeper and exits cleanly, through land.py's own run_guard, and asks whether
// the sleeper is still there afterwards.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-nobrowser-'));
const pidfile = path.join(dir, 'child.pid');
const leaky = path.join(dir, 'leaky.cjs');
fs.writeFileSync(leaky, [
  "const { spawn } = require('node:child_process');",
  "const fs = require('node:fs');",
  // the shape a browser takes when a guard launches it: in the guard's own group, outliving the guard if nobody ends it
  "const p = spawn('sleep', ['240'], { stdio: 'ignore' });",
  'p.unref();',
  "fs.writeFileSync(" + JSON.stringify(pidfile) + ", String(p.pid));",
  'process.exit(0);',
  ''
].join('\n'));

const probe = [
  'import importlib.util, sys, json',
  '_land, _guard, _root = sys.argv[1], sys.argv[2], sys.argv[3]',
  'spec = importlib.util.spec_from_file_location("land", _land)',
  'm = importlib.util.module_from_spec(spec)',
  'sys.argv = ["land.py"]',
  'try:',
  '    spec.loader.exec_module(m)',
  'except SystemExit:',
  '    pass',
  'code, took = m.run_guard(_guard, _root, 20)',
  'print(json.dumps({"code": code, "took": took}))',
  ''
].join('\n');

const out = spawnSync('python3', ['-c', probe, path.join(root, 'scripts', 'land.py'), leaky, dir],
  { encoding: 'utf8', timeout: 40000 });
const said = String(out.stdout || '') + String(out.stderr || '');
assert.match(said, /"code": 0/, 'the probe guard has to run through land.py\'s own run_guard: ' + said.slice(-800));
const child = Number(fs.readFileSync(pidfile, 'utf8').trim());
assert.ok(child > 0, 'the probe guard must have started a child');

// give the kill a moment, then look for the child. A zombie is not running: it has already exited and is waiting to be
// reaped, and no signal can remove it - the live process is what this asks about.
const state = () => {
  try {
    const stat = fs.readFileSync('/proc/' + child + '/stat', 'utf8');
    return stat.slice(stat.lastIndexOf(')') + 2).trim().split(' ')[0];
  } catch (e) { return ''; }
};
const alive = () => { const st = state(); return st !== '' && st !== 'Z'; };
let waited = 0;
while (alive() && waited < 20) { spawnSync('sleep', ['0.2']); waited += 1; }
if (alive()) {
  try { process.kill(child, 'SIGKILL'); } catch (e) { /* already gone */ }
  assert.fail('a guard that ended must not leave the process it started behind: ' + child + ' was still running after it - '
    + 'that is how 1,540 zombie chrome collected on one box and every page.goto there began to time out');
}

console.log('ok - a guard that has ended leaves nothing running behind it');
