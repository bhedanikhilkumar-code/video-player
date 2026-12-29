// Round 13360 (w12): the landing lock was taken before the prep and held through the prep, the round's tests and the gate,
// so a landing held it for 95-120 s and the next lane waited that long or died waiting. The fast path takes it for the merge
// alone: the gate runs outside it, and once the lock is ours the base the gate proved is compared with the live tip - a
// string comparison - before anything is committed.
//
// The decision is one function so this guard can drive every branch of it: merge on a match, and the two different
// stalenesses named apart, because w13 spent a window chasing a fetch that was never stale. The fallback matters most: when
// the comparison cannot be made, the fast path goes back to the slow one rather than guessing.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'fastmerge-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40);

// 1. the four verdicts, from three shas and nothing else
const verdicts = drive(`
print(json.dumps({
  "match": m.fast_merge_verdict("${A}", "${A}", "${A}"),
  "during": m.fast_merge_verdict("${A}", "${B}", "${A}"),
  "at_prep": m.fast_merge_verdict("${A}", "${B}", "${C}"),
  "no_base": m.fast_merge_verdict(None, "${B}", "${A}"),
  "no_tip": m.fast_merge_verdict("${A}", None, "${A}"),
}))
`);
assert.equal(verdicts.match, 'merge', 'a base that is still the live tip merges (' + JSON.stringify(verdicts) + ')');
assert.equal(verdicts.during, 'behind-during-gate', 'a base that was the tip at prep and is not now went behind during the gate (' + JSON.stringify(verdicts) + ')');
assert.equal(verdicts.at_prep, 'behind-at-prep', 'a base that was already behind at prep is the prep being stale (' + JSON.stringify(verdicts) + ')');
assert.equal(verdicts.no_base, 'cannot-compare', 'a report with no base cannot be compared (' + JSON.stringify(verdicts) + ')');
assert.equal(verdicts.no_tip, 'cannot-compare', 'an unreadable tip cannot be compared (' + JSON.stringify(verdicts) + ')');

// 2. a lock that already names this branch is held, not waited for - the deadlock w13 hit on its retry
const held = drive(`
m.lock_held_by_me = lambda root, lane, tok: True
def boom(*a, **k):
    raise AssertionError("acquire_lock was called for a lock this call already holds")
m.acquire_lock = boom
print(json.dumps({"returned": m.take_lock("tok", "w12/round-1", root=".")}))
`);
assert.equal(held.returned, 'held by this call', 'a self-held lock is a no-op (' + JSON.stringify(held) + ')');

// 3. a free lock is taken, and the wait is recorded so the merge line can carry it
const took = drive(`
calls = []
m.lock_held_by_me = lambda root, lane, tok: False
m.acquire_lock = lambda tok, lane, root='.', units=None: calls.append(lane) or 'sha'
got = m.take_lock("tok", "w12/round-1", root=".")
print(json.dumps({"got": got, "calls": calls, "wait": m._LOCK_WAIT_SECONDS >= 0}))
`);
assert.equal(took.got, 'sha', 'a free lock is taken (' + JSON.stringify(took) + ')');
assert.deepEqual(took.calls, ['w12/round-1'], 'exactly once (' + JSON.stringify(took) + ')');
assert.equal(took.wait, true, 'and the wait is recorded for the merge line (' + JSON.stringify(took) + ')');

// 4. the merge line carries the wait when there was one, and stays clean when there was not
const lines = drive(`
m._LOCK_WAIT_SECONDS = 37.0
waited = m.merge_line("base0000", "commit00", "merge000", 1234, None)
m._LOCK_WAIT_SECONDS = 0.0
free = m.merge_line("base0000", "commit00", "merge000", 1234, None)
print(json.dumps({"waited": waited, "free": free}))
`);
assert.match(lines.waited, /lock-wait=37s/, 'the merge line carries the lock wait (' + lines.waited + ')');
assert.doesNotMatch(lines.free, /lock-wait/, 'and says nothing when there was no wait (' + lines.free + ')');

console.log('PASS the fast path merges on a match, names the two stalenesses apart, falls back when it cannot compare, and a self-held lock is a no-op');
