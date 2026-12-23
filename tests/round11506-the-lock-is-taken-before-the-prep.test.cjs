// Round 11506 (worker 4), from main, w14 and w6. The landing lock is taken after the prep and the gate today, so the tip can
// move under a prep: w6's re-apply reset to the origin/main its call had fetched at the start and committed onto a base that had
// already moved, and w14 lost a landing to a second move inside one call. The lock is taken before the prep now and held until
// after the merge, and waiting for it is ls-remote reads, which cost no REST at all.
//
// Two cases are driven here - a lock that frees up is waited for and taken, a lock that never frees costs the lane nothing but
// the wait - and the order is read out of the source, because "before the prep, before the gate, before the commit" is the
// contract. A guard that would still pass if someone moved the acquire back down is not a guard.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'lockfirst-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util, time
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

calls = {'n': 0}
def held_twice_then_free(root):
    calls['n'] += 1
    return calls['n'] <= 2
m.lock_ref_present = held_twice_then_free
waited = m.wait_for_lock_free('.', 5, pause=0.01)

calls['n'] = 0
def always_held(root):
    calls['n'] += 1
    return True
m.lock_ref_present = always_held
t0 = time.time()
gave_up = m.wait_for_lock_free('.', 0.2, pause=0.01)
elapsed = time.time() - t0
print(json.dumps({'waited': waited, 'gave_up': gave_up, 'elapsed': round(elapsed, 2), 'reads': calls['n'],
                  'reserve': [m.WAIT_RESERVE, m.LOCK_RESERVE, m.ROUND_TEST, m.PREP_ALLOW, m.CALL_BUDGET], 'stale': m.LOCK_STALE_AFTER}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.waited, true, 'a lock that frees up is waited for and taken');
assert.equal(out.gave_up, false, 'a lock that never frees gives up when the budget runs out');
assert.ok(out.elapsed < 1.0, 'and gives up on time rather than hanging: ' + out.elapsed + ' s');
assert.ok(out.reads > 1, 'the wait reads the ref over git, not once: ' + out.reads + ' reads');

// From main: the reserve has to cover the prep, a single round test and the merge, and it has to be a round test rather than a
// gate - holding the lock for a 20-35 s gate is what would turn the fleet serial. These numbers are the contract, so they are
// asserted rather than described.
const [reserve, mergeReserve, roundTest, prepAllow, callBudget] = out.reserve;
assert.equal(reserve, mergeReserve + roundTest + prepAllow, 'the reserve is the prep, one round test and the merge: ' + out.reserve.join('/'));
assert.ok(roundTest >= 12 && roundTest <= 20, 'the reserve is planned around a 12 to 20 s round test, not a gate: ' + roundTest + ' s');
assert.ok(reserve < callBudget, 'and the reserve leaves room to wait at all inside a ' + callBudget + ' s call: ' + reserve + ' s');

// From main and w2: a live hold is about the reserve long, so a stale threshold under it used to break a live lock and put two
// landings at once. Round NUMBER: the threshold is 40 s now, on purpose - an abandoned lock has to be breakable inside the 45 s a
// call can wait - and the protection moved from age to evidence, asserted below against the abandoned rule itself.
assert.ok(out.stale < 45, 'the stale threshold fits inside the 45 s a call can wait, so an abandoned lock is breakable: ' + out.stale + ' s');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// Round 13472 (w4), from the nightly's fifth chunk: this went red at 0.3 s because the gate call grew arguments -
// gate_patches(args), ref= and timeout= - and the anchor spelled the whole argument list out. The order is the subject;
// the arguments are not. Each anchor is now the call's SHAPE, up to the point where the arguments start, so a call that
// gains or loses an argument still has to keep its place in the sequence.
const early = src.indexOf('if not wait_for_lock_free(root, _budget');
const prep = src.indexOf("print('land: running --prep");
const gate = src.indexOf('gate_tree(root, args.base,');
const commit = src.indexOf('push_and_merge(args.base,');
assert.ok(early > 0, 'the early wait is there');
assert.ok(prep > 0, 'the prep is run from the landing path: ' + prep);
assert.ok(gate > 0, 'the gate is run on the prepared tree: ' + gate);
assert.ok(commit > 0, 'and the commit is made after it: ' + commit);
assert.ok(early < prep, 'the lock is waited for and taken before the prep: ' + early + ' < ' + prep);
assert.ok(prep < gate && gate < commit, 'and the prep, gate and commit keep their order: '
  + [early, prep, gate, commit].join(' < '));
const held = src.indexOf('_held_early = _early is not None');
assert.ok(held > early && held < prep && /acquire_lock\(tok, args\.branch, root=root, units=_units\)/.test(src.slice(early, held)),
  'the acquire itself is inside the early block, between the wait and the flag - a lane that waits and then does not take the lock would release one it never held: ' + early + ' < ' + held);
assert.equal((src.match(/if not _held_early and _contends:/g) || []).length, 1, 'and the later acquire is skipped once the lock is held, so one call takes it once');
assert.ok(/stop\(2, 'another lane held the landing lock for the whole/.test(src), 'a lane that cannot get the lock says so and does no prep');
assert.ok(/git', 'ls-remote', 'origin', LOCK_REF/.test(src), 'the wait is ls-remote, which costs no REST');
assert.ok(/max\(0\.0, CALL_BUDGET - WAIT_RESERVE\)/.test(src), 'the wait is budgeted against the reserve, so a lane that waited can still land');
assert.ok(/WAIT_RESERVE = LOCK_RESERVE \+ ROUND_TEST \+ PREP_ALLOW/.test(src), 'and that reserve is the prep, the round test and the merge');
// Round NUMBER: 11610 lowered the threshold from 150 s to 40 s on purpose, so an abandoned lock can be broken inside the 45 s a
// call can wait. The protection a live hold used to get from age now comes from evidence: lock_abandoned() needs two missed beats
// AND the holder's branch to be absent, which a live hold never satisfies. Both halves are asserted here.
assert.ok(/VP_LOCK_STALE_AFTER', '40'/.test(src), 'the stale threshold is 40 s, so an abandoned lock is breakable inside a call');
assert.ok(/lock_abandoned\(age, holder, branch_ref_present\(root, holder\)\)/.test(src),
  'and the abandoned rule still asks whether the holder has a branch: age alone must not break a live hold');
assert.ok(!/WAIT_RESERVE = .*GUARD_COST/.test(src), 'the gate is not in the wait reserve: a lane that wants a gate runs it outside the lock with --gate-only');
console.log('PASS the lock is taken before the prep and waited for over ls-remote (early ' + early + ' < prep ' + prep + '), with ' + reserve + ' s kept back for the prep, a ' + roundTest + ' s round test and the merge');
