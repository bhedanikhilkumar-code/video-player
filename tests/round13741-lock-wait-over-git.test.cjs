// Round 13741 (w4): a wait for the landing lock costs the git protocol, not the API budget.
//
// From main, on w2's measurement: its 170 s lock wait cost 1,186 of 5,000 requests, and a lane that queues spends the hour's
// budget queueing. The lock is a ref, and `git ls-remote` reads it for free. This drives acquire_lock() against a real local
// remote with the lock ref staged, counts every REST call the fake api sees, and asserts three things: an unchanged holder
// costs almost nothing over a long wait, a ref that goes away is taken with a single create, and when git cannot answer the
// REST path still waits and still refuses. On the base the first of those is red, because every poll is a create, a read and a
// commit read.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

function git(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' failed: ' + (r.stderr || ''));
  return (r.stdout || '').trim();
}

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-lockgit-'));
  const bare = path.join(dir, 'origin.git');
  const work = path.join(dir, 'work');
  git(dir, ['init', '-q', '--bare', bare]);
  git(dir, ['clone', '-q', bare, work]);
  fs.writeFileSync(path.join(work, 'a.txt'), 'a\n');
  git(work, ['add', 'a.txt']);
  git(work, ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'base']);
  git(work, ['push', '-q', 'origin', 'HEAD:main']);
  // The held lock: a commit whose message is the holder's, pushed as refs/locks/land.
  fs.writeFileSync(path.join(work, 'b.txt'), 'b\n');
  git(work, ['add', 'b.txt']);
  git(work, ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'land lock 2026-12-23T17:00:00Z by w9-round-1 unit tooling pid 4242 run abc123']);
  git(work, ['push', '-q', 'origin', 'HEAD:refs/locks/land']);
  return { dir, bare, work };
}

function drive(fx, opts) {
  const probe = `
import importlib.util, io, json, os, subprocess, sys, threading, time, urllib.error
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
CALLS = []
def held_sha():
    out = subprocess.run(['git', 'ls-remote', 'origin', 'refs/locks/land'], cwd='.',
                         stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    text = (out.stdout or b'').decode().strip()
    return text.split()[0] if text else 'd' * 40
REST_HELD = ${opts.restHeld ? 'True' : 'False'}
def ref_exists():
    if REST_HELD:
        return True
    out = subprocess.run(['git', 'ls-remote', 'origin', 'refs/locks/land'], cwd='.',
                         stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return bool((out.stdout or b'').strip())
def fake_api(method, path, body=None, tok=None, quiet=False):
    CALLS.append(method + ' ' + path)
    if path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if path.endswith('/commits/' + 'a' * 40):
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if path.endswith('/git/commits/' + held_sha()):
        return {'message': 'land lock 2026-12-23T17:00:00Z by w9-round-1 unit tooling pid 4242 run abc123',
                'committer': {'date': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() - 5))}}
    if path.endswith('/git/commits') and method == 'POST':
        return {'sha': 'c' * 40}
    if path.endswith('/git/refs') and method == 'POST':
        if ref_exists():
            raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)
        return {}
    if '/git/ref/' in path and method == 'GET':
        if not ref_exists():
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {'object': {'sha': held_sha()}}
    if method == 'DELETE':
        return {}
    return {}
m.api = fake_api
m.api.__module__ = m.__name__
m.api.__name__ = 'api'
# Round 14941 (w29): the claim is a git push now and push_lock_ref takes the stub path only when api_stub() says a stub is
# installed. This probe's origin is a real fixture repository, so the git fast-path is left alone and only the marker is
# set - without it the push went to the real repository with the stub's token and came back "Authentication failed".
m.api_stub = lambda: True
m.LOCK_POLL = 0.2
m.LOCK_STAGGER = 0.0
m.lane_offset = lambda lane: 0.0
m.branch_ref_present = lambda root, holder: False
m.lock_wait_budget = lambda elapsed: ${opts.seconds}.0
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
${opts.extra || ''}
t.join(10)
out['returned'] = not t.is_alive()
out['said'] = tee.buf.getvalue()
out['calls'] = CALLS
print('PROBE' + json.dumps(out))
`;
  const p = spawnSync('python3', ['-c', probe], {
    cwd: fx.work, encoding: 'utf8', timeout: 25000,
    env: Object.assign({}, process.env, { VP_CLAIM_CACHE: path.join(fx.dir, 'claims.json') }),
  });
  const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
  assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
  return JSON.parse(line.slice(5));
}

// A. The same holder for the whole wait: a 2 s wait at a 0.2 s poll is ten looks, and only the first may cost anything.
const fx1 = fixture();
const a = drive(fx1, { seconds: 2 });
assert.equal(a.sha, undefined, 'a held lock was taken: ' + JSON.stringify(a).slice(0, 300));
assert.equal(a.stopped, '5', 'the wait did not end in the refusal: ' + JSON.stringify(a).slice(0, 300));
const aCalls = a.calls.length;
// The fixed cost of reaching for the lock is six calls - the tip, its tree, the candidate lock commit, the refused create, the
// ref read and the holder's message. What must not grow is the WAIT: a wait of twice the length must cost the same.
assert.ok(aCalls <= 8, 'an unchanged holder cost ' + aCalls + ' REST calls over a ten-look wait: ' + JSON.stringify(a.calls));
const fx1b = fixture();
const a2 = drive(fx1b, { seconds: 4 });
assert.equal(a2.calls.length, aCalls, 'a wait twice as long cost ' + a2.calls.length + ' calls against ' + aCalls + ': the '
  + 'wait is still paying per look: ' + JSON.stringify(a2.calls));

// B. The ref goes away mid-wait: taken with one create, and the landing runs.
const fx2 = fixture();
const b = drive(fx2, {
  seconds: 4,
  extra: "def drop():\n    time.sleep(0.6)\n    subprocess.run(['git', 'push', '-q', 'origin', ':refs/locks/land'], cwd='.', stderr=subprocess.DEVNULL)\nthreading.Thread(target=drop, daemon=True).start()",
});
assert.ok(b.sha, 'a lock that went away was not taken: ' + JSON.stringify(b).slice(0, 400));
const bPosts = b.calls.filter((c) => c.startsWith('POST') && c.includes('/git/refs'));
assert.equal(bPosts.length, 2, 'taking a released lock took ' + bPosts.length + ' creates: ' + JSON.stringify(b.calls));

// C. The accept case: git cannot answer, so the REST path is used and the wait still refuses as it did.
const fx3 = fixture();
git(fx3.work, ['remote', 'set-url', 'origin', path.join(fx3.dir, 'gone.git')]);
const c = drive(fx3, { seconds: 2, restHeld: true });
assert.equal(c.stopped, '5', 'with git unreachable the landing did not wait and refuse: ' + JSON.stringify(c).slice(0, 300));
assert.ok(c.calls.some((x) => x.includes('/git/ref/locks/land')),
  'with git unreachable the REST path was not used: ' + JSON.stringify(c.calls));

console.log('PASS an unchanged holder costs at most a handful of requests over a long wait, a released lock is taken with one '
  + 'create, and with git unreachable the REST path still waits and still refuses');
