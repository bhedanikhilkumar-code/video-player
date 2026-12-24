#!/usr/bin/env node
// Round 8546 (worker 4, from main). The landing lock used to be take-it-or-abort: two attempts, then a sentence telling the
// lane to re-roll. That is the most expensive answer available - a lane that waits inside the call is one idle process, while
// a lane that aborts and re-invokes pays a whole round trip, a fresh gate and a new chance to lose its base. Worker 3 needed
// five attempts for 9471 and every abort was the lock or the base, never a conflict in its own change.
//
// So the lock now waits: it polls, up to what is left of the call's own budget, and aborts only when that is spent. The
// stale break and the own-corpse reclaim are untouched - this is about a lock that is legitimately held.
//
// The test drives acquire_lock itself against a fake server, because the thing being tested is the waiting loop, not the
// shape of the source: a holder that lets go, a holder that outlasts the wait, a call with no budget left to wait with, a
// lock that goes stale mid-wait, and a lane finding its own killed hold.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const harness = `
import datetime, json, sys, time, urllib.error
sys.path.insert(0, 'scripts')
import land

class Fake:
    def __init__(self, release_after=None, stale=False, holder='another-lane'):
        self.attempts = 0
        self.release_after = release_after
        self.stale = stale
        self.holder = holder
        self.held = True   # the lock starts in another lane's hands; a DELETE or release_after lets it go
    def __call__(self, method, path, body=None, tok=None):
        if path.endswith('/git/ref/heads/main'):
            return {'object': {'sha': 'a' * 40}}
        if method == 'GET' and path.endswith('/commits/' + 'a' * 40):
            return {'commit': {'tree': {'sha': 'b' * 40}}}
        if method == 'POST' and path.endswith('/git/commits'):
            return {'sha': 'c' * 40}
        if method == 'POST' and path.endswith('/git/refs'):
            self.attempts += 1
            if self.release_after is not None and self.attempts > self.release_after:
                self.held = False
            if self.held:
                raise urllib.error.HTTPError(path, 422, 'Reference already exists', None, None)
            self.held = True
            return {'ref': body['ref']}
        if method == 'GET' and '/git/ref/' in path:
            if not self.held:
                raise urllib.error.HTTPError(path, 404, 'Not Found', None, None)
            return {'object': {'sha': 'd' * 40}}
        if method == 'GET' and '/commits/' in path:
            age = 500 if self.stale else 4
            when = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=age)).strftime('%Y-%m-%dT%H:%M:%SZ')
            return {'committer': {'date': when}, 'message': 'land lock ' + when + ' by ' + self.holder}
        if method == 'DELETE' and '/git/refs/' in path:
            self.held = False
            return {}
        raise AssertionError('unexpected call %s %s' % (method, path))


def run(name, fake, lane='w4-8546', budget_elapsed=0.0, wait=None, poll=0.1):
    land.api = fake
    land.LOCK_WAIT = wait if wait is not None else 60
    land.LOCK_POLL = poll
    land.CALL_STARTED = time.monotonic() - budget_elapsed
    started = time.monotonic()
    out = []
    real_print = print
    land.print = lambda *a, **k: out.append(' '.join(str(x) for x in a))
    try:
        try:
            sha = land.acquire_lock('tok', lane)
            result = {'name': name, 'took': sha, 'exited': None}
        except SystemExit as e:
            result = {'name': name, 'took': None, 'exited': e.code}
    finally:
        land.print = real_print
    result['seconds'] = round(time.monotonic() - started, 2)
    result['said'] = out
    result['attempts'] = fake.attempts
    result['held_at_end'] = fake.held
    return result


results = []
results.append(run('released', Fake(release_after=1)))
results.append(run('outlasted', Fake(release_after=10 ** 9), wait=1))
results.append(run('spent', Fake(release_after=10 ** 9), budget_elapsed=100))
results.append(run('stale', Fake(stale=True)))
results.append(run('own', Fake(holder='w4-8546'), lane='w4-8546'))
budgets = [land.lock_wait_budget(20), land.lock_wait_budget(90), land.lock_wait_budget(50), land.lock_wait_budget(0)]
print(json.dumps({'results': results, 'budgets': budgets}))
`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8546-'));
const harnessPath = path.join(tmp, 'harness.py');
fs.writeFileSync(harnessPath, harness);
const out = spawnSync('python3', [harnessPath], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.equal(out.status, 0, 'the harness ran: ' + (out.stderr || ''));
const data = JSON.parse(out.stdout.trim().split('\n').pop());
const by = Object.fromEntries(data.results.map((r) => [r.name, r]));

assert.equal(by.released.took, 'c'.repeat(40), 'a holder that lets go hands the lock over');
assert.ok(by.released.attempts > 1, 'and only after more than one attempt');
assert.ok(by.released.said.some((l) => /waiting up to/.test(l)), 'saying it is waiting rather than re-rolling');
assert.ok(by.released.said.some((l) => /took the landing lock after waiting/.test(l)), 'and then that it took it');

assert.equal(by.outlasted.exited, 5, 'a lock that outlasts the wait still ends the landing');
assert.ok(by.outlasted.seconds >= 1, 'after actually waiting: ' + by.outlasted.seconds + ' s');
assert.ok(by.outlasted.said.some((l) => /ABORT: .*waited 1 s for it/.test(l)),
  'and the sentence says it waited: ' + by.outlasted.said.join(' | '));
assert.ok(by.outlasted.said.some((l) => /Retry once/.test(l)), 'and tells the lane to retry once');

assert.equal(by.spent.exited, 5, 'no budget means no wait');
assert.ok(by.spent.seconds < 0.9, 'and it does not sleep anyway: ' + by.spent.seconds + ' s');
assert.ok(by.spent.said.some((l) => /no time left in its own budget/.test(l)), 'it says why it did not wait');

assert.equal(by.stale.took, 'c'.repeat(40), 'a stale lock is still broken and taken');
assert.ok(by.stale.said.some((l) => /stale .*breaking it and taking it/.test(l)), 'and says so');
assert.ok(by.stale.seconds < 0.9, 'without waiting first: ' + by.stale.seconds + ' s');
assert.equal(by.own.took, 'c'.repeat(40), 'a lane still reclaims its own killed hold');
assert.ok(by.own.said.some((l) => /own branch/.test(l)), 'and says that too');
assert.ok(by.own.seconds < 0.9, 'without waiting first: ' + by.own.seconds + ' s');

assert.deepEqual(data.budgets, [60, 0, 30, 60],
  'a fresh call waits 60 s, a call at 90 s of a 105 s wall waits none, 50 s in waits 30, and the cap holds');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8546: the landing lock waits for a live holder up to what is left of the call, and aborts only when that is spent');
