// Round 8574 (worker 4, from main). A round that needs several files to hold still at once - two bundles and index.html - cannot win
// a window under twenty seconds while other lanes relink app-1: w2's 9707 tried against three relinks in three minutes. The landing
// lock is the only place that window exists, so --reapply runs the round's own script there, on the base the lock holds, and its plan
// is what gets committed. The tests still run on the tree it produced.
//
// What this checks is the runner: a script that prints the contract yields a plan, one that fails or prints nothing yields an error
// naming which, and one that runs past its budget is killed and reported rather than left holding the lock. The wiring into main() is
// a labelled shape assertion at the end.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8574-'));
// A script the runner can execute directly: `--reapply` is a shell command, so a lane can pass 'sh ./x.sh' as well, and this passes
// the path itself with the bit set to prove that form works too.
const script = (name, body) => { const p = path.join(tmp, name); fs.writeFileSync(p, '#!/bin/sh\n' + body + '\n'); fs.chmodSync(p, 0o755); return p; };

const okScript = script('ok.sh', 'echo "base ' + 'a'.repeat(40) + '"\necho "files index.html app-1.x.js"\necho "delete app-1.y.js"\necho "patch m.py"');
const badScript = script('bad.sh', 'echo "boom" >&2; exit 3');
const silentScript = script('silent.sh', 'echo "nothing useful here"');
const slowScript = script('slow.sh', 'sleep 5');

const driver = `
import sys, json, time
sys.path.insert(0, "scripts")
import land
out = {}
plan, secs, err = land.run_reapply(${JSON.stringify(okScript)}, ".", dict(), 20)
out["ok"] = {"plan": plan, "secs_ge_zero": secs >= 0, "err": err}
plan, secs, err = land.run_reapply(${JSON.stringify(badScript)}, ".", dict(), 20)
out["failed"] = {"plan": plan, "err": err}
plan, secs, err = land.run_reapply(${JSON.stringify(silentScript)}, ".", dict(), 20)
out["silent"] = {"plan": plan, "err": err}
started = time.time()
plan, secs, err = land.run_reapply(${JSON.stringify(slowScript)}, ".", dict(), 1)
out["slow"] = {"plan": plan, "err": err, "bounded_seconds": round(time.time() - started, 1)}
print(json.dumps(out))
`;
fs.writeFileSync(path.join(tmp, 'driver.py'), driver);
const out = JSON.parse(execFileSync('python3', [path.join(tmp, 'driver.py')], { cwd: root, encoding: 'utf8' }).trim());

assert.equal(out.ok.err, null, 'a script that prints the contract is accepted: ' + JSON.stringify(out.ok));
assert.equal(out.ok.plan.base, 'a'.repeat(40), 'its base is the plan\'s base: ' + JSON.stringify(out.ok.plan));
assert.deepEqual(out.ok.plan.files, ['index.html', 'app-1.x.js'], 'and its files, including the bundle it names');
assert.deepEqual(out.ok.plan.delete, ['app-1.y.js'], 'and the deletion the whole-file line carries');
assert.ok(out.ok.secs_ge_zero, 'and how long it took, so the lock time is readable');

assert.equal(out.failed.plan, null, 'a failing script yields no plan');
assert.match(out.failed.err, /failed \(exit 3\)/, 'and an error naming its exit code: ' + JSON.stringify(out.failed.err));
assert.equal(out.silent.plan, null, 'a script that prints nothing usable yields no plan');
assert.match(out.silent.err, /did not print the "base <sha>" and "files <paths>" lines/, 'and says which lines were missing: '
  + JSON.stringify(out.silent.err));

assert.equal(out.slow.plan, null, 'a script that runs past its budget yields no plan');
assert.match(out.slow.err, /still running at 1 s and was killed/, 'and says it was killed at the budget: ' + JSON.stringify(out.slow.err));
assert.ok(out.slow.bounded_seconds < 4, 'and the call returned promptly rather than holding the lock: ' + out.slow.bounded_seconds + ' s');

// Shape assertion, labelled: the call sits inside the lock, before the commit.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const lockAt = src.indexOf('acquire_lock(tok, args.branch)\n    atexit.register(release_lock, tok)');
const callAt = src.indexOf('if args.reapply and not args.check_only:');
assert.ok(lockAt > 0 && callAt > lockAt, 'the re-apply runs after the lock is taken');
assert.ok(src.indexOf('def push_and_merge(') > callAt, 'and before the commit is made');

console.log('round8574: --reapply runs a round\'s own script inside the lock, bounded, and refuses cleanly when it fails or overruns');
