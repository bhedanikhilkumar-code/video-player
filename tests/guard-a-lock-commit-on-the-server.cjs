// GUARD-BUDGET: 60 s
// Round 16042 (w13), measured on the real lock after 16041: the claim POST is cheap and the git push --force that followed it still spent 27.4 s
// packing, because the lock commit is built in the worktree with parents=[] and the remote has never seen it. Measured on a throwaway ref: a push
// that creates a ref 27 s (17.3 s pack-objects, 27.1 s send-pack), a push that updates one 0.85 s, one API POST 0.6 s.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes("globals()['_SERVER_LOCK_SHA'] = made['sha']"), 'the lock commit is written on the server, not pushed');
assert.ok(src.includes("'message': message, 'tree': tree, 'parents': []"), 'with the message the local lock commit carries and the tree it points at');
assert.ok(src.includes("api('POST', '/repos/%s/git/refs' % REPO, {'ref': LOCK_REF, 'sha': made['sha']}"), 'and the ref is created on what the API returned');
assert.ok(src.includes("_server_sha = globals().pop('_SERVER_LOCK_SHA', None)"), 'the lock the caller gets back is the server commit');
assert.ok(/e\.code == 422:\n\s+return False, 'held'/.test(src), '422 - the ref is there - is somebody holding the lock');
assert.ok(src.includes('def claim_ref_first(root):') && src.includes("_rule_fixture(root, 'claim-then-push.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land
assert land.api_stub() is None, 'no stub in this drive'

LOCK_MSG = 'land lock 2026-12-29T01:00:00Z by w13/round-16042 unit page pid 4242 run abc123'
calls = []
pushed = []
class R(object):
    def __init__(self, rc=0, out=''):
        self.returncode = rc
        self.stdout = out
        self.stderr = '' if rc == 0 else 'error: failed to push some refs (rejected)'
PUSH_RC = [0]
def fake_run(cmd, *a, **k):
    if 'log' in cmd:
        return R(0, LOCK_MSG + '\\n')
    if 'rev-parse' in cmd:
        return R(0, 'basetipsha\\n')
    if 'push' in cmd:
        pushed.append(cmd)
        return R(PUSH_RC[0])
    return R(0, '')
RAISE = [None]
def fake_api(method, path, body=None, tok=None, quiet=False):
    calls.append((method, path, body))
    if RAISE[0]:
        raise RAISE[0]
    if path.endswith('/git/commits'):
        return {'sha': 'serverlocksha'}
    return {'ref': 'refs/locks/land'}
land.subprocess.run = fake_run
land.api = fake_api

ok, why = land.push_lock_ref('.', 'lockcommit', tok='t0ken')
assert ok is True and why == '', 'the take is the claim and the server commit'
assert [c[1].rsplit('/', 1)[-1] for c in calls] == ['commits', 'refs'], 'two calls, commit then ref: %r' % [c[1] for c in calls]
assert calls[0][2]['message'] == LOCK_MSG, 'the ref names the lane, pid and run the local lock commit carried'
assert calls[0][2]['tree'] == 'basetipsha' and calls[0][2]['parents'] == [], 'on a tree the remote has, with no parents'
assert calls[1][2]['sha'] == 'serverlocksha', 'and the ref points at what the API returned'
assert pushed == [], 'no push runs on the create: that is the 27 s'
assert land.parse_lock_message(calls[0][2]['message'])['pid'] == 4242, 'and the identity still reads back'

calls[:] = []
pushed[:] = []
RAISE[0] = urllib.error.HTTPError('u', 422, 'exists', {}, io.BytesIO(b''))
ok, why = land.push_lock_ref('.', 'lockcommit', tok='t0ken')
assert ok is False and why == 'held', 'two lanes claiming at once: the loser reads 422 and reports held'
assert pushed == [], 'and nothing is pushed over the winner\\'s ref'

calls[:] = []
pushed[:] = []
PUSH_RC[0] = 1
RAISE[0] = urllib.error.HTTPError('u', 404, 'no', {}, io.BytesIO(b''))
ok, why = land.push_lock_ref('.', 'lockcommit', tok='t0ken')
assert ok is False and why == 'held', 'an API that does not answer falls back to the push that creates the ref'
assert len(pushed) == 1 and '--force' not in pushed[0], 'and that fallback is the plain create, not a force over nothing'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the lock commit is written on the server');
