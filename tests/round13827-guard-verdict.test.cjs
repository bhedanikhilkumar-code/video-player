#!/usr/bin/env node
// GUARD-BUDGET: 25 s - five python loads of the landed copy and one subprocess that is expected to exit 9; no landing, no page load.
// Round 13827 (w4), tooling: a merge that succeeded is never reported as a lost round, and a 405 on the merge PUT is asked again.
//
// w6's 13711 merged and then printed "reached the end of main() without a commit and a merge" and exited 9, because the re-apply
// path prints LANDED and require_merged reads a flag only the first-attempt path set. A lane that trusts the last line over git
// re-runs the round, and that is one claim with two merges on it. This guard drives the real functions the verdict depends on:
// the retry decision with its own sleeps recorded, and require_merged itself, whose exit code and sentence are the outcome.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const LAND = path.join(root, 'scripts', 'land.py');
const src = fs.readFileSync(LAND, 'utf8');

function py(script, expectStatus = 0) {
  const f = path.join(os.tmpdir(), 'round' + process.pid + '-' + Math.random().toString(36).slice(2) + '.py');
  fs.writeFileSync(f, script);
  const r = spawnSync('python3', [f], { cwd: root, encoding: 'utf8' });
  fs.unlinkSync(f);
  assert.equal(r.status, expectStatus, 'the landed land.py ran as expected (status ' + r.status + '): ' +
    String((r.stderr || '') + (r.stdout || '')).slice(-600));
  return r.stdout;
}
const json = (s) => JSON.parse(s.trim().split('\n').pop());

// 1. A 405 is asked again, and the wait before the second ask is real (recorded, not slept through by the guard).
const retried = json(py(`
import sys, json, urllib.error
sys.path.insert(0, 'scripts')
import land
calls, sleeps = [], []
def once(pull, title):
    calls.append(title)
    if len(calls) == 1:
        raise urllib.error.HTTPError('u', 405, 'Method Not Allowed', {}, None)
    return {'sha': 'a' * 40}
m = land.merge_with_405_backoff(once, {'number': 4242}, 'the title', sleep=lambda s: sleeps.append(s))
print(json.dumps({'sha': m['sha'], 'calls': len(calls), 'sleeps': sleeps}))
`));
assert.equal(retried.sha, 'a'.repeat(40), 'the merge the retry obtained is the one returned: ' + JSON.stringify(retried));
assert.equal(retried.calls, 2, 'exactly one more ask after a 405: ' + JSON.stringify(retried));
assert.deepEqual(retried.sleeps, [3], 'and it waits before asking again rather than hammering: ' + JSON.stringify(retried.sleeps));

// 2. A 403 is a fact, not a transient: raised on the first refusal, with no wait and no second ask.
const forbidden = json(py(`
import sys, json, urllib.error
sys.path.insert(0, 'scripts')
import land
calls, sleeps = [], []
def once(pull, title):
    calls.append(title)
    raise urllib.error.HTTPError('u', 403, 'Forbidden', {}, None)
try:
    land.merge_with_405_backoff(once, {'number': 4243}, 't', sleep=lambda s: sleeps.append(s))
    print(json.dumps({'raised': False, 'calls': len(calls), 'sleeps': sleeps}))
except urllib.error.HTTPError as e:
    print(json.dumps({'raised': True, 'code': e.code, 'calls': len(calls), 'sleeps': sleeps}))
`));
assert.equal(forbidden.raised, true, 'a 403 is raised, not swallowed: ' + JSON.stringify(forbidden));
assert.equal(forbidden.code, 403, 'and it is the 403 that comes out: ' + JSON.stringify(forbidden));
assert.equal(forbidden.calls, 1, 'a 403 is never retried: ' + JSON.stringify(forbidden));
assert.deepEqual(forbidden.sleeps, [], 'and never waited on: ' + JSON.stringify(forbidden.sleeps));

// 3. A merge that keeps refusing is still a refusal: the bounded asks end in the error, not in a silent success.
const exhausted = json(py(`
import sys, json, urllib.error
sys.path.insert(0, 'scripts')
import land
calls, sleeps = [], []
def once(pull, title):
    calls.append(title)
    raise urllib.error.HTTPError('u', 405, 'Method Not Allowed', {}, None)
try:
    land.merge_with_405_backoff(once, {'number': 4244}, 't', sleep=lambda s: sleeps.append(s))
    print(json.dumps({'raised': False, 'calls': len(calls), 'sleeps': sleeps}))
except urllib.error.HTTPError as e:
    print(json.dumps({'raised': True, 'code': e.code, 'calls': len(calls), 'sleeps': sleeps}))
`));
assert.equal(exhausted.raised, true, 'three refusals end in the error: ' + JSON.stringify(exhausted));
assert.equal(exhausted.calls, 3, 'two more asks, not an unbounded loop: ' + JSON.stringify(exhausted));
assert.deepEqual(exhausted.sleeps, [3, 8], 'with the pauses growing: ' + JSON.stringify(exhausted.sleeps));

// 4. The terminal message and the merge cannot disagree. require_merged is the thing that prints the abort, so it is driven
//    itself: with the merge recorded it returns, and with nothing recorded it exits 9 with that sentence - which is the
//    behaviour w6's landing hit after a real merge.
const returned = json(py(`
import sys, types, json
sys.path.insert(0, 'scripts')
import land
land._PHASE['merged'] = True
land.require_merged(types.SimpleNamespace(gate_only=False, check_only=False, resume=None))
print(json.dumps({'returned': True}))
`));
assert.equal(returned.returned, true, 'a recorded merge passes require_merged without an abort');
const aborted = py(`
import sys, types
sys.path.insert(0, 'scripts')
import land
land._PHASE['merged'] = False
land.require_merged(types.SimpleNamespace(gate_only=False, check_only=False, resume=None))
`, 9);
assert.match(aborted, /reached the end of main\(\) without a commit and a merge/,
  'and a call with no merge still aborts, in those words: ' + aborted.slice(0, 200));

// 5. The route that merged and then aborted records the merge where it is proved - between the proof and the verdict, so no
//    route can print LANDED without it. This one is a source-order assertion and says so: the behaviour it stands for (a
//    re-apply that merges exits 0) needs a landing with a conflict, which is the next real one, not this guard.
assert.match(src, /if not \(on_github and is_parent\):[\s\S]{0,1200}?_PHASE\['merged'\] = True[\s\S]{0,400}?print\('LANDED/,
  'the step-4 verdict records the merge before it prints it');
assert.equal((src.match(/merge_with_405_backoff\(merge_once, pr, title\)/g) || []).length, 2,
  'both merge call sites - first attempt and re-apply - go through the retry');

console.log('PASS the merge is recorded where it is proved, and only a 405 is asked again');
