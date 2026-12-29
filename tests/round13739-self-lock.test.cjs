// Round 13739 (w4): a landing does not wait for its own lock.
//
// From main, on w14's ten lost minutes: a landing refused with "another lane holds the landing lock (held 10 s ago by
// w14-round-13734)" - its own round's name - waited the full 600 s and stopped. This drives acquire_lock() itself against a
// staged lock ref and asserts four things: a holder under this lane's own round name whose process is gone is reclaimed; a
// holder that is this very process is carried on with; a holder under this lane's bare name still behaves as it did; and a
// holder from ANOTHER lane still waits, which is the case that must never become a reclaim.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

function drive(message, pid, seconds) {
  const probe = `
import importlib.util, io, json, os, sys, threading, time, urllib.error
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
CALLS = []
HELD = {'message': ${JSON.stringify(message)}, 'pid': (os.getpid() if ${pid} == -1 else ${pid}),
        'date': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() - 5))}
HELD_ON = [True]
def fake_api(method, path, body=None, tok=None, quiet=False):
    CALLS.append(method + ' ' + path)
    if path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if path.endswith('/commits/' + 'a' * 40):
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if path.endswith('/git/commits/' + 'd' * 40):
        return {'message': HELD['message'], 'committer': {'date': HELD['date']}}
    if path.endswith('/git/commits') and method == 'POST':
        return {'sha': 'c' * 40}
    if path.endswith('/git/refs') and method == 'POST':
        if HELD_ON[0]:
            raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)
        return {}
    if '/git/ref/' in path and method == 'GET':
        if not HELD_ON[0]:
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {'object': {'sha': 'd' * 40}}
    if method == 'DELETE':
        HELD_ON[0] = False
        return {}
    return {}
m.api = fake_api
m.api.__module__ = m.__name__
m.api.__name__ = 'api'
# Round 14941 (w29): round 13741 gave the wait a git fast-path (lock_ref_via_git, a real git ls-remote) and the claim itself
# is a git push now, chosen as a stub by api_stub(). This probe replaces api by hand, so both markers have to be set too:
# without them acquire_lock read the fleet's own lock, waited it out, and pushed to the real repository with a fixture's
# token - "Authentication failed" from a test that only meant to test the wait.
m.lock_ref_via_git = lambda root=None: (('held', 'd' * 40) if HELD_ON[0] else ('gone', None))
m.api_stub = lambda: True
m.LOCK_POLL = 0.2
m.LOCK_STAGGER = 0.0
m.lane_offset = lambda lane: 0.0
m.branch_ref_present = lambda root, holder: False   # no network in a probe: the case is the name, not the branch
m.lock_wait_budget = lambda elapsed: ${seconds}.0
m.CALL_STARTED = time.monotonic()
class Tee(object):
    def __init__(self, real):
        self.real = real
        self.buf = io.StringIO()
    def write(self, s):
        self.buf.write(s)
        self.real.write(s)
        return len(s)
    def flush(self):
        self.real.flush()
tee = Tee(sys.stdout)
sys.stdout = tee
out = {}
def run():
    try:
        out['sha'] = m.acquire_lock('tok', 'w14', root='.')
    except SystemExit as e:
        out['stopped'] = str(e.code)
    except BaseException as e:
        out['error'] = repr(e)
t = threading.Thread(target=run, daemon=True)
t.start()
t.join(8)
out['returned'] = not t.is_alive()
out['said'] = tee.buf.getvalue()
out['deleted'] = [c for c in CALLS if c.startswith('DELETE')]
print('PROBE' + json.dumps(out))
`;
  const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 20000 });
  const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
  assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
  return JSON.parse(line.slice(5));
}

// A. This lane's own round name, process gone: reclaimed at once, not waited for. Red on the base, which waits it out.
const a = drive('land lock 2026-12-23T17:00:00Z by w14-round-13734 unit tooling pid 999999 run deadbeef', 999999, 3);
assert.ok(a.returned, 'a dead lock under this lane\'s own round name was still being waited for: ' + (a.said || ''));
assert.ok(a.sha, 'the landing did not take the lock: ' + JSON.stringify(a).slice(0, 400));
assert.ok(a.deleted.some((c) => c.includes('locks/land')), 'the dead lock was not cleared: ' + JSON.stringify(a.deleted));

// B. A lock this very process holds: carried on with, and the line says so.
const b = drive('land lock 2026-12-23T17:00:00Z by w14-round-13736 unit tooling pid 4242 run abc123', -1, 3);
assert.ok(b.returned, 'a lock held by this call itself was still being waited for: ' + (b.said || ''));
assert.ok(b.sha, 'the landing did not carry on with its own lock: ' + JSON.stringify(b).slice(0, 400));

// C. The bare name with a dead process: what the base already did, kept.
const c = drive('land lock 2026-12-23T17:00:00Z by w14 unit tooling pid 999999 run deadbeef', 999999, 3);
assert.ok(c.returned && c.sha, 'a dead lock under this lane\'s bare name stopped being reclaimed: ' + (c.said || ''));

// D. Another lane, alive: still waits, and never reclaims. This is the case a name comparison must not swallow.
const d = drive('land lock 2026-12-23T17:00:00Z by w9-round-13734 unit tooling pid 4242 run abc123', -1, 2);
assert.equal(d.sha, undefined, 'a lock held by another lane was taken: ' + JSON.stringify(d).slice(0, 400));
assert.equal(d.stopped, '5', 'a lock held by another lane did not end in the refusal that says so: ' + JSON.stringify(d).slice(0, 400));
assert.equal(d.deleted.length, 0, 'a lock held by another lane was deleted: ' + JSON.stringify(d.deleted));
assert.match(d.said || '', /w9/, 'the wait does not name the other lane: ' + (d.said || '').slice(0, 400));
assert.match(d.said || '', /waited \d+ s/, 'the refusal does not say it waited: ' + (d.said || '').slice(0, 400));

console.log('PASS a dead lock under this lane\'s own round name is reclaimed, a lock this call holds is carried on with, the '
  + 'bare name still reclaims a dead hold, and another lane\'s lock still waits and is never deleted');
