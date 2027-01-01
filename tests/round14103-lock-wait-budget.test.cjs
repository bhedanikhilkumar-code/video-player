#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 14103 (w4), tooling: the lock wait has one clock, one line and a clean abort, whichever path it takes.
//
// main's find, from w10's two stalls and reproduced live on 14077's second attempt: the landing waited 262 s for the lock and
// printed nothing. strace on the live process showed GET /git/ref/locks/land, GET /git/commits/<holder>, one git ls-remote,
// a quiet 422, repeat. The clock and the sentence both sat inside the branch that only runs when git's sha for the lock ref
// matches the sha REST last read - and a holder beating its heartbeat moves that sha every few seconds, so the branch is
// skipped and the refusal path spins with nothing checked and nothing said.
//
// This drives acquire_lock - the real entry path - with the API stubbed and lock_ref_via_git made to return a NEW holder sha
// on every read, which is the state that skipped the clock. Two cases, because the wait must still take a lock that frees:
//   REFUSE: the lock never frees -> the wait says it once and stops at its budget instead of spinning. On the base this case
//           never returns, which is how the guard fails there (the driver is run under a wall, and a driver that outlives it
//           is the failure).
//   ACCEPT: the ref is free on the third attempt -> acquire_lock returns the lock commit and says it took the lock.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');
const WALL = 60; // seconds the driver may take; a wait that never stops is the defect this round removes

const DRIVER = String.raw`
import importlib.util, json, sys, urllib.error

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

CASE = sys.argv[2]

# A small budget so the wait is seconds, not minutes; the loop reads these through the module.
land.LOCK_POLL = 0.02
land.LOCK_POLL_PAUSE = 0.02
land.lock_wait_budget = lambda elapsed, wait=None, budget=None, reserve=None: 2.0

post_tries = [0]
reads = [0]

def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if method == 'GET' and '/commits/' in path and 'git' not in path:
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if method == 'POST' and path.endswith('/git/commits'):
        return {'sha': 'c' * 40}
    if method == 'POST' and path.endswith('/git/refs'):
        post_tries[0] += 1
        if CASE == 'accept' and post_tries[0] >= 3:
            return {'ref': land.LOCK_REF, 'object': {'sha': 'c' * 40}}
        raise urllib.error.HTTPError('http://x', 422, 'Reference already exists', {}, None)
    if method == 'GET' and '/git/ref/' in path:
        return {'object': {'sha': 'holder-' + str(reads[0])}}
    if method == 'GET' and '/git/commits/' in path:
        return {'message': 'land lock 2026-12-25T01:00:00Z by w9 unit all pid 1 run abc',
                'committer': {'date': '2026-12-25T01:00:00Z'}}
    if method == 'DELETE':
        return {}
    raise AssertionError('unexpected api call: ' + method + ' ' + path)

land.api = fake_api
# The holder beats its heartbeat: every read of the ref over git names a different commit, so the branch that holds the
# clock never matches and the loop stays in the refusal path.
def fake_git(root):
    reads[0] += 1
    return 'held', 'holder-' + str(reads[0])
land.lock_ref_via_git = fake_git
# Round 14986 (w29): the claim is a git push now and push_lock_ref takes the stub path only when api_stub() says a stub is
# installed. This probe replaces the API by hand, so the marker has to be set too - without it the push went to the real
# repository with the stub's token and the wait ended in a refusal instead of the free lock this case stages.
land.api_stub = lambda: True
land.start_heartbeat = lambda *a, **k: None
land.install_term_release = lambda *a, **k: None

out = {'returned': None, 'stopped': None}
try:
    out['returned'] = land.acquire_lock('tok', 'w4', root='.')
except SystemExit as e:
    out['stopped'] = e.code
except BaseException as e:
    out['stopped'] = 'raised ' + type(e).__name__ + ': ' + str(e)[:200]
out['post_tries'] = post_tries[0]
print(json.dumps(out))
`;

function drive(kase, seconds) {
  const r = spawnSync('python3', ['-c', DRIVER, LAND, kase], { encoding: 'utf8', timeout: seconds * 1000 });
  return r;
}

// REFUSE: the lock never frees. The wait must stop at its budget, on its own, with a line that says it is waiting.
const refuse = drive('refuse', WALL);
assert.equal(refuse.error && refuse.error.code, undefined,
  'the lock wait never stopped: the driver was still running after ' + WALL + ' s, which is the spin this round removes');
const refuseOut = (refuse.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{') && l.endsWith('}')).pop();
let refuseVerdict;
try { refuseVerdict = JSON.parse(refuseOut); } catch (e) {
  console.error('the refuse case printed no verdict:\n' + (refuse.stdout || '') + (refuse.stderr || ''));
  process.exit(1);
}
assert.notEqual(refuseVerdict.stopped, null,
  'the wait did not stop on a lock that never freed; it came back with ' + JSON.stringify(refuseVerdict.returned));
assert.equal(refuseVerdict.stopped, 5, 'the wait stopped with ' + JSON.stringify(refuseVerdict.stopped) + ' rather than a lock refusal (5)');
const said = (refuse.stdout || '').split('\n').filter((l) => l.includes('waiting on remote claims since'));
assert.ok(said.length >= 1, 'the wait never said it was waiting on the remote - that silence is what w10 and 14077 sat through');
assert.equal(said.length, 1, 'the wait said it ' + said.length + ' times; it says it once');

// ACCEPT: the ref frees on the third attempt. The wait must take the lock and say so, not stop.
const accept = drive('accept', WALL);
const acceptOut = (accept.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{') && l.endsWith('}')).pop();
let acceptVerdict;
try { acceptVerdict = JSON.parse(acceptOut); } catch (e) {
  console.error('the accept case printed no verdict:\n' + (accept.stdout || '') + (accept.stderr || ''));
  process.exit(1);
}
assert.equal(acceptVerdict.stopped, null, 'a lock that freed on the third attempt was refused (stop ' + acceptVerdict.stopped + ')');
assert.ok(acceptVerdict.returned, 'acquire_lock returned nothing for a lock it took');
assert.ok((accept.stdout || '').includes('took the landing lock'), 'the wait took the lock without saying so');
assert.equal(acceptVerdict.post_tries, 3, 'the wait took ' + acceptVerdict.post_tries + ' attempts to take a lock that freed on the third');

console.log('PASS a lock that never frees stops at its budget, says it is waiting once, and gives the lock back');
console.log('PASS a lock that frees on the third attempt is taken and named');
