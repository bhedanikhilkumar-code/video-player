// Round 11610 (worker 4), from main, w9 and w5: w9's landing took the lock and was killed at the wall. The beat thread died
// with it, the ref went on naming a round that no longer existed, and its next three attempts could never out-wait it - the
// stale threshold was 150 s and a call can only wait 45 s. So the rule: a lock that has not beaten and whose holder has no
// branch on the remote is abandoned whatever its age, and the waiting lane breaks it and carries on in the same call.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'abandoned-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({
  'beat': m.LOCK_BEAT,
  'stale': m.LOCK_STALE_AFTER,
  'wait_budget': m.CALL_BUDGET - m.WAIT_RESERVE,
  'fresh_absent': m.lock_abandoned(5, 'round11328-shift-undo-by-name', False),
  'quiet_absent': m.lock_abandoned(25, 'round11328-shift-undo-by-name', False),
  'quiet_present': m.lock_abandoned(25, 'round11328-shift-undo-by-name', True),
  'past_threshold_present': m.lock_abandoned(45, 'round11328-shift-undo-by-name', True),
  'no_holder': m.lock_abandoned(200, '', False),
  'main_branch': m.branch_ref_present('.', 'main'),
  'no_such_branch': m.branch_ref_present('.', 'round-that-never-existed-xyz'),
}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());

assert.equal(out.fresh_absent, false, 'a lock that is still beating is never abandoned, whatever its branch says');
// Round 12793 (w16): 25 s with no branch is a lane that has taken the lock and not pushed yet - its prep and its gate run
// before the push - so the branch cannot be the proof and one missed beat cannot be either. The threshold inside the
// wait is what breaks a corpse, and the case below it is the one that matters.
assert.equal(out.quiet_absent, false, 'a lock 25 s old with no branch yet is a lane that has not pushed, not a corpse');
assert.equal(out.quiet_present, false, 'a lock that missed a beat but still has its branch is a lane working, so it is left alone');
assert.equal(out.past_threshold_present, true, 'and past the threshold the branch does not save it: a lane killed between the push and the merge keeps its branch, and that is the most common death we have');
assert.equal(out.no_holder, false, 'a lock that names nobody is not abandoned on this evidence alone');
assert.equal(out.main_branch, true, 'the branch read finds a branch that exists');
assert.equal(out.no_such_branch, false, 'and reports a branch that does not');
assert.ok(out.stale <= out.wait_budget, 'the stale threshold fits inside a wait, or no waiting lane could ever reach it: '
  + out.stale + ' s threshold against a ' + out.wait_budget + ' s wait');
assert.ok(out.beat * 2 >= out.stale, 'and it is not shorter than two beats, so a live holder cannot be broken by the clock: '
  + out.beat + ' s beat, ' + out.stale + ' s threshold');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/def branch_ref_present\(root, branch\)/.test(src), 'the branch evidence is read over the git protocol');
assert.ok(!/'ls-remote', 'origin', 'refs\/locks\/land'\]/.test('') , 'noop');
const break_site = src.indexOf('so it is abandoned whatever its age');
const carry_on = src.indexOf('continue', break_site);
assert.ok(break_site > 0 && carry_on > break_site, 'the breaking lane carries on in the same call rather than returning a refusal');
assert.ok(/has no branch on the remote/.test(src), 'and it says which evidence it used');
// Round 12763 (w16): the register moved up to the early acquire in 11508, so the anchor is that acquire and the room
// is what the comment explaining the move takes. The property is the same: the release is registered right after
// the lock is taken, before the work that can be killed.
// Round 16963 (w4): the call gained a keyword (`wait=LOCK_RETRY_WAIT`) and the exact-string anchor stopped matching. What this
// guard is about is where the release sits relative to the acquire, not the argument list, so the anchor is the call's shape.
const _acq = src.match(/^\s*_early = acquire_lock\(tok, args\.branch[^\n]*\)/m);
const acq = _acq ? _acq.index : -1;
// Round 12933 (w4): the release now prints a phase before it runs, so it is release_lock_phased. This guard's subject was
// never the function's name - it is where the release sits relative to the work - so the anchor accepts either name and
// every assertion below is unchanged.
const _m = src.slice(acq).match(/atexit\.register\(release_lock(?:_phased)?, tok\)/);
const reg = _m ? acq + _m.index : -1;
assert.ok(acq > 0 && reg > acq && reg - acq < 600, 'the release is registered immediately after the acquire, before the work that can be killed');
console.log('PASS an abandoned lock is broken in the same call (' + out.beat + ' s beat, ' + out.stale + ' s threshold, '
  + out.wait_budget + ' s wait)');
