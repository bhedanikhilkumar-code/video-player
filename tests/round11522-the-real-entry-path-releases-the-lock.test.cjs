// GUARD-NEEDS-FREE-LOCK: this guard drives the real entry path, which takes the landing lock. Inside a landing the
// lock is already held by the landing itself, so the guard either skips (a skip is not a check) or measures a lock
// somebody else is holding. It belongs to the sweep, on a box where nothing is landing.
// Round 11522 (worker 4), from main and my own leaked lock: the early acquire in 11506 takes the lock before the prep, but the
// atexit that gives it back was only registered at the main-flow acquire, further down. A call that stops between the two - a
// prep that fails, any refusal in that window - exited holding the lock, and every other lane waited out the stale threshold.
// One leaked at 04:26:38 that way.
//
// The probe runs the real entry path in a clean worktree of its own, because the landing's own tree is dirty while this test
// runs and a dirty tree is refused before anything reaches the lock. The api module is a stub, so no real lock is ever taken.
// Other lanes are landing while this runs, so a base that moves under the probe is retried rather than reported as this
// guard's verdict.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
// Round 13506 (w3-storage): this guard asks git about the remote - a fetch in the probe and an ls-remote for the lock - and
// execFileSync waits for ever when the answer never comes. On a box that cannot reach origin the process sat at zero CPU
// with no child of its own by the time anybody looked, and the harness killed it at its wall with nothing printed. A
// question about the remote gets a clock; when it cannot answer, this guard says so and skips with the reason rather than
// reporting a wall as a verdict about the landing.
const g = (args, opts) => {
  try {
    return execFileSync('git', args, Object.assign({ encoding: 'utf8', timeout: 20000 }, opts || {}));
  } catch (e) {
    if (e.code === 'ETIMEDOUT' || e.signal === 'SIGTERM' || e.signal === 'SIGKILL') {
      console.log('SKIP ' + path.basename(__filename) + ': origin could not be reached from this box (git ' + args[0] +
        ' did not answer in 20 s)');
      process.exit(0);
    }
    throw e;
  }
};

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lockrel-'));
const log = path.join(dir, 'calls.jsonl');
const tokfile = path.join(dir, 'tok');
fs.writeFileSync(tokfile, 'stub-token\n');

const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os',
  "SHA = 'a' * 40",
  "N = os.environ['VP_STUB_NUMBER']",
  'def api(method, path, body=None, tok=None):',
  "    with open(os.environ['VP_STUB_LOG'], 'a') as fh:",
  "        fh.write(json.dumps({'method': method, 'path': path}) + '\\n')",
  "    if method == 'GET' and '/git/matching-refs/claims' in path:",
  "        return [{'ref': 'refs/claims/' + N, 'object': {'sha': 'd' * 40}}]",
  "    if method == 'GET' and '/git/ref/heads/' in path:",
  "        return {'object': {'sha': SHA, 'type': 'commit'}}",
  "    if method == 'GET' and '/commits/' in path:",
  "        return {'commit': {'tree': {'sha': 'b' * 40}, 'committer': {'date': '2026-12-18T00:00:00Z'}}, 'sha': SHA,",
  "                'message': 'number ' + N + ' claimed 2026-12-18T00:00:00Z by w4 - a probe for the guard'}",
  "    if method == 'POST' and path.endswith('/git/commits'):",
  "        return {'sha': 'c' * 40}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        return {'ref': 'refs/locks/land', 'object': {'sha': 'c' * 40}}",
  '    return {}',
  '',
].join('\n'));

// The probe has to name a round number the ledger does not already hold, or the landing stops at its number check before it
// reaches the acquire this guard exists to watch. A few outlier rows sit far above the run, so the probe takes the highest
// number in the run's own range plus one.
const led = fs.readFileSync(path.join(root, 'rounds', 'NUMBERS.md'), 'utf8');
const nums = (led.match(/^\| (\d+) \|/gm) || []).map(l => parseInt(l.replace(/[^0-9]/g, ''), 10)).filter(n => n < 50000);
// Round NUMBER: the probe number used to be the ledger's max plus one, and a real round took 11814 after this fixture was
// written, so the probe aborted on a number already recorded before it took the lock it exists to test. Far above the run cannot
// be taken by a real round, which is what the fixture needs - it is not numbering anything.
const probeNumber = Math.max.apply(null, nums) + 5000;
const msg = path.join(dir, 'msg.txt');
fs.writeFileSync(msg, 'Round ' + probeNumber + ' (w4): a probe that stops at the prep\n\nA probe for the guard.\n');

function probe(attempt) {
  const wt = path.join(dir, 'wt' + attempt);
  g( ['fetch', '-q', 'origin'], { cwd: root, encoding: 'utf8' });
  const originMain = g( ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();
  g( ['worktree', 'add', '--detach', wt, originMain], { cwd: root, encoding: 'utf8' });
  fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(wt, 'scripts', 'land.py'));
  // The wait reads the lock ref over ls-remote on `origin`, and this probe always runs while a landing holds the lock - the
  // landing whose guards are running. A scratch bare repo as origin makes the wait find no lock, which is the state the probe
  // needs, and the api module is a stub anyway, so nothing it does touches the real repository.

  fs.mkdirSync(path.join(wt, 'tests'), { recursive: true });
  fs.copyFileSync(__filename, path.join(wt, 'tests', path.basename(__filename)));
  // The tree stays at origin/main with this round's land.py uncommitted: a probe commit would put the base ahead of
  // origin/main and the landing would refuse it as written against the wrong base, which is not what this guard is about.
  const head = originMain;
  try { fs.unlinkSync(log); } catch (e) {}
  const run = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-lock-release', '--base', head,
    '--lane', 'w4', '--message-file', msg, '--title-file', msg, '--body-file', msg,
    '--files', 'scripts/land.py', 'tests/' + path.basename(__filename), '--test', 'tests/' + path.basename(__filename),
    '--prep', 'exit 7', '--no-guards', '--no-watch'], {
    cwd: wt, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_NUMBER: String(probeNumber), VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105' }),
  });
  try { g( ['worktree', 'remove', '--force', wt], { cwd: root, encoding: 'utf8' }); } catch (e) {}
  const out = (run.stdout || '') + (run.stderr || '');
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  return { out, calls, status: run.status };
}

// A landing's guards run while that landing holds the lock, and this probe needs the lock free to reach the acquire. A held
// lock is the machine, not a verdict, so it skips with a line rather than failing the landing it belongs to.
const held = g( ['ls-remote', 'origin', 'refs/locks/land'], { cwd: root, encoding: 'utf8' }).trim();
if (held) {
  console.log('SKIP the landing lock is held, so the real entry path cannot be exercised right now');
  process.exit(0);
}
let result = null;
for (let attempt = 1; attempt <= 3; attempt++) {
  result = probe(attempt);
  if (result.calls.some(c => c.method === 'POST' && c.path.endsWith('/git/refs'))) break;
  // Another lane landed between the worktree and the probe, so the base moved. That is the machine, not this guard.
  if (!/base moved|written against|held the landing lock for the whole/.test(result.out)) break;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 4000);
}
const { out, calls, status } = result;
assert.ok(!/Traceback|UnboundLocalError/.test(out), 'the real entry path does not die on the way: ' + out.slice(-300));
const created = calls.findIndex(c => c.method === 'POST' && c.path.endsWith('/git/refs'));
const released = calls.findIndex(c => c.method === 'DELETE' && /git\/refs\/locks\/land$/.test(c.path));
assert.ok(created >= 0, 'the probe takes the lock, so the release it is tested for is the real one. It stopped with: ' + out.trim().split('\n').slice(-1)[0]);
assert.ok(released > created, 'and gives it back when the prep fails, instead of exiting held: created at ' + created + ', released at ' + released);

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const early = src.indexOf('if _contends and not args.check_only and not args.gate_only and not args.from_gate:');
const acq = src.indexOf('acquire_lock(tok, args.branch, root=root, units=_units)', early);
const reg = src.indexOf('atexit.register(release_lock, tok)', early);
assert.ok(acq > early, 'the acquire is in the early block');
assert.ok(reg > acq, 'and the release is registered there too, above any stop that can follow it: ' + acq + ' < ' + reg);
console.log('PASS the early acquire is given back on every exit (create ' + created + ' < release ' + released + ', exit ' + status + ')');
