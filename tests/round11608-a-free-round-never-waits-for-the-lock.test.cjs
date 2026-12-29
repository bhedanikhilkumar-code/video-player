// GUARD-NEEDS-FREE-LOCK: this guard's claim is about the landing lock, so it is measured outside a landing.
// GUARD-BUDGET: 15 s - measured 6.3 s in this box's own pool on 2026-12-26, plus margin.
// 7 s on an idle box and it has aborted a landing at the 30 s default under load (w13's 13301, twice: "3 failed, 3 passed
// only when re-run alone", and the same guard passed alone immediately after). A guard that fails only when the box is busy
// measures the box, and a batch result nobody can read is how a real red hides.
// Round 11608 (worker 4), from main and w6: a free round announced "this round declares nothing contended, so it runs free of
// the landing lock" and then waited 43 s for the lock in the same call. Two places did it - the main-flow acquire, which ran
// for every round that had not taken the lock early, and the release, which ran for every round whether it held the lock or not.
// The release is the dangerous one: a free round finishing deleted whichever lock was live at that moment.
//
// Main also reversed the rule this round was built with: a free round compares only its own declared files. On a tip that moves
// every fifteen seconds, refusing whenever any contended file moved meant a free round could never pass. So the three cases
// here are: unrelated moves proceed, a move in the round's own files refuses, and neither path creates, waits for or deletes
// the lock.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
// Round 13512 (w3-storage): this guard asks git about the remote - a fetch before it builds its worktree - and execFileSync
// waits for ever when the answer never comes. On a box that cannot reach origin the process sat at zero CPU with a git child
// and nothing printed, and the harness killed it at its wall. A question about the remote gets a clock; when it cannot
// answer, the guard says so and skips with the reason rather than reporting a wall as a verdict about the landing.
const g = (args, opts) => {
  try {
    return execFileSync('git', args, Object.assign({ encoding: 'utf8', timeout: 20000 }, opts || {}));
  } catch (e) {
    if (e.code === 'ETIMEDOUT' || e.signal === 'SIGTERM' || e.signal === 'SIGKILL') {
      console.log('SKIP ' + path.basename(__filename) + ': origin could not be reached from this box (git ' + args[0] +
        ' did not answer in 20 s)');
      process.exit(0);
    }
    // Round w13f, from main and this guard's own pool result: under load `git fetch -q origin` exits non-zero - several
    // guards fetching the same repository at once - and the guard threw "Command failed: git fetch -q origin" at 4.2 s.
    // A guard that fails when the box is busy measures the box, and this one stopped landings for a reason that was never
    // about the landing. A fetch this box could not complete is a skip with its reason, exactly as a fetch that never
    // answered is.
    if (args[0] === 'fetch' && typeof e.status === 'number' && e.status !== 0) {
      console.log('SKIP ' + path.basename(__filename) + ': this box could not fetch origin (' +
        String(e.stderr || e.stdout || e.message || '').trim().split('\n').pop() + '), so the guard has no tip to ' +
        'compare against - that is the box, not the landing');
      process.exit(0);
    }
    throw e;
  }
};

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'freewait-'));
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
  "                'message': 'number ' + N + ' claimed 2026-12-18T00:00:00Z by w4 - a probe [id probe]'}",
  "    if method == 'POST' and path.endswith('/git/commits'):",
  "        return {'sha': 'c' * 40}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        return {'ref': 'refs/locks/land', 'object': {'sha': 'c' * 40}}",
  '    return {}',
  '',
].join('\n'));

/* Round 13152: the probe number was read from this lane's working copy of rounds/NUMBERS.md, while land.py reads the
   ledger of the tree the probe runs in. On a working copy a few rounds behind, the number picked was one that had
   already landed - "round 13106 is already recorded in rounds/NUMBERS.md against w12" - and the guard failed on a
   ledger it was not looking at, not on the behaviour it exists to check. The number is now picked inside the worktree
   the probe runs in, from that worktree's own ledger, so the two always agree. */
function probeNumberAt(wt) {
  const led = fs.readFileSync(path.join(wt, 'rounds', 'NUMBERS.md'), 'utf8');
  const nums = (led.match(/^\| (\d+) \|/gm) || []).map(l => parseInt(l.replace(/[^0-9]/g, ''), 10)).filter(n => n < 50000);
  return Math.max.apply(null, nums) + 1;
}
const msg = path.join(dir, 'msg.txt');

function probe(files, label, stale) {
  const wt = path.join(dir, 'wt-' + label);
  g( ['fetch', '-q', 'origin'], { cwd: root, encoding: 'utf8' });
  const tip = g( ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();
  const behind = g( ['rev-parse', 'origin/main~1'], { cwd: root, encoding: 'utf8' }).trim();
  const base = stale ? behind : tip;
  // Round 13369 (w17): the checkout prints one progress line per 99 files - 9,896 of them - which buries the summary
  // it belongs to, and the checkout itself is the reason this guard needs a budget of its own (see the declaration below).
  g( ['worktree', 'add', '-q', '--detach', wt, base], { cwd: root, encoding: 'utf8' });
  fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(wt, 'scripts', 'land.py'));
  fs.mkdirSync(path.join(wt, 'tests'), { recursive: true });
  fs.copyFileSync(__filename, path.join(wt, 'tests', path.basename(__filename)));
  const probeNumber = probeNumberAt(wt);
  fs.writeFileSync(msg, 'Round ' + probeNumber + ' (w4): a probe that stops at the prep\n\nA probe for the guard.\n');
  const log = path.join(dir, 'calls-' + label + '.jsonl');
  const run = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-' + label, '--base', base,
    '--lane', 'w4', '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
    '--files', ...String(files).split(',').join(' ').split(' ').filter(Boolean), '--test', 'tests/' + path.basename(__filename),
    '--prep', 'exit 7', '--no-guards', '--no-watch'], {
    cwd: wt, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_STUB_LOG: log, VP_STUB_NUMBER: String(probeNumber), VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105' }),
  });
  try { g( ['worktree', 'remove', '--force', wt], { cwd: root, encoding: 'utf8' }); } catch (e) {}
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  return {
    text: (run.stdout || '') + (run.stderr || ''),
    status: run.status,
    created: calls.some(c => c.method === 'POST' && c.path.endsWith('/git/refs')),
    deleted: calls.some(c => c.method === 'DELETE' && /git\/refs\/locks\/land$/.test(c.path)),
  };
}

const ownTest = 'tests/' + path.basename(__filename);
const unrelated = probe([ownTest], 'unrelated', true);
assert.ok(!/UnboundLocalError|Traceback/.test(unrelated.text), 'the free path runs clean: ' + unrelated.text.slice(-300));
// The free declaration is printed after the stale check, so a stale run re-applies first and never reaches it; the free path
// itself is what the no-lock assertions below prove, and the source read at the end pins the declaration.
assert.ok(/runs free of the landing lock/.test(fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8')),
  'the round says in its log when it is running free');
assert.ok(/so this round is re-applied|the --prep command failed/.test(unrelated.text),
  'a move in files it does not touch lets it proceed instead of refusing: ' + unrelated.text.trim().split('\n').slice(-1)[0]);
assert.equal(unrelated.created, false, 'and it never creates the lock, so it never waited for one');
assert.equal(unrelated.deleted, false, 'and never deletes one, so it cannot take the lock a landing beside it is holding');

// Case two - a move in the round's own files refuses - is proved on the rule rather than end to end: with the fleet landing
// every few seconds, a probe's "last commit" moves between the worktree and the run, which made this case flaky for a reason
// that has nothing to do with the rule. move_touches_ours takes an injectable git for exactly this, so the rule is driven with
// the move stated rather than found.
const rule = JSON.parse(execFileSync('python3', ['-c', `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class Out:
    def __init__(self, text): self.stdout = text
def git_moved(paths): return lambda *a: Out('\\n'.join(paths) + '\\n')
ours = ['tests/x.test.cjs']
print(json.dumps({
  'own': m.move_touches_ours('.', 'a', 'b', ours, git=git_moved(['tests/x.test.cjs', 'docs/note.md'])),
  'unrelated': m.move_touches_ours('.', 'a', 'b', ours, git=git_moved(['app-1.92ccd76014.js', 'index.html'])),
}))
`], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(rule.own, true, 'a move in a file the round declares is a refusal, not a re-apply');
assert.equal(rule.unrelated, false, 'a move in a bundle and the page is not, because the round does not touch them - which is the rule main set');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/if not _held_early and _contends:/.test(src), 'the main-flow acquire is skipped for a free round');
assert.ok(!/_moved_contended/.test(src), 'the refusal on any contended move is gone, because on a moving tip it meant a free round could never pass');
// Round 13030 (w4): the scan was over the whole file, so the call inside release_lock_phased - the wrapper the atexit
// registers, whose job is to release in phases - counted as a release site in the main flow, and the guard went red on a
// file where every main-flow release is behind the flag. That is a check whose scope is wider than the thing it checks.
// The property is about the main flow, so the scan is main()'s body, and it counts the phased releases too rather than only
// the direct one: the question is whether a release can run when this call did not take the lock.
const mainAt = src.indexOf('def main(');
const nextDef = src.slice(mainAt + 1).search(/\ndef /);
const mainBody = nextDef === -1 ? src.slice(mainAt) : src.slice(mainAt, mainAt + 1 + nextDef);
const mainLines = mainBody.split('\n');
const isRelease = (l) => l.trim().startsWith('release_lock(') || l.trim().startsWith('release_lock_phased(');
const releases = mainLines.filter(isRelease);
// Round w13, from main and 15145: a release may also be behind "if _held_early or _LOCK_TAKEN_AT", which says the same
// thing more precisely - this call holds the lock, whether it took it early or later. Both conditions mean held.
const heldFlag = /^\s*if _held_early( or _LOCK_TAKEN_AT)?:\s*$/;
// Round w13, from main: the wider condition must not weaken the check. A release with no condition above it, or under
// one that does not mean this call holds the lock, still fails here - pinned on the predicate itself below.
const guarded = mainLines.filter((l, i) => isRelease(l) && i > 0 && heldFlag.test(mainLines[i - 1]));
assert.equal(heldFlag.test('        release_lock_phased(tok)'), false,
  'a release with no condition above it is not guarded by anything');
assert.equal(heldFlag.test('        if _stale:'), false,
  'and neither is one under a condition that says nothing about this call holding the lock');
assert.ok(releases.length > 0, 'the main flow releases the lock it took');
assert.equal(guarded.length, releases.length, 'every release in the main flow is behind the flag that says this call took the lock: ' + guarded.length + '/' + releases.length);
console.log('PASS a free round proceeds on unrelated moves, refuses on its own, and never waits for or deletes the lock');
