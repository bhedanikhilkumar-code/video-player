// GUARD-BUDGET: 60 s
// Round 16041 (w13). Measured on the real lock (16039's probe, GIT_TRACE_PERFORMANCE on a throwaway ref): a push that CREATES the lock ref spends
// 17.3 s in pack-objects and 27.1 s in send-pack, a push that UPDATES a ref already on the remote takes 0.85 s, and one API POST creates a ref in
// 0.6 s. So the claim is the POST, on a commit the remote already has, and the push becomes the cheap update that carries this call's lock commit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def claim_ref_first(root):'), 'the lock ref must not be created by a push that packs the repository (27 s vs 0.6 s)');
assert.ok(src.includes('if tok and claim_ref_first(root):'), 'and it is the create that asks, before the push');
assert.ok(src.includes("_rule_fixture(root, 'claim-then-push.py')"), 'the rule is a committed fixture the guard can drive');
assert.ok(src.includes("'git', 'push', '--force', url"), 'the push after the claim is the update that carries this call\u0027s lock commit');
assert.ok(/e\.code == 422:\n\s+return False, 'held'/.test(src), '422 - the ref is there - is somebody holding the lock, so one lane wins a race');
assert.ok(src.includes("api('DELETE', '/repos/%s/git/refs/%s' % (REPO, LOCK_PATH), tok=tok, quiet=True)"),
  'a push that fails after the claim hands the ref back instead of sitting on it');
assert.ok(src.includes('def lock_identity_present(message):'), 'a ref claimed on the tip carries no lock message for a moment');
assert.ok(/if not lock_identity_present\(info\.get\('message'\)\):\n\s+print\([^)]*\n?[^)]*\)\n\s+return False/.test(src),
  'and the wait reads it again rather than breaking a claim somebody is writing');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land
assert land.api_stub() is None, 'no stub in this drive'

calls = []
pushed = []
class R(object):
    def __init__(self, rc=0, out=''):
        self.returncode = rc
        self.stdout = out
        self.stderr = '' if rc == 0 else 'error: failed to push some refs (rejected)'
PUSH_RC = [0]
def fake_run(cmd, *a, **k):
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
    return {'ref': 'refs/locks/land'}
land.subprocess.run = fake_run
land.api = fake_api

ok, why = land.push_lock_ref('.', 'lockcommit', tok='t0ken')
assert ok is True and why == '', 'a claim and an update are the take'
assert [c[0] for c in calls] == ['POST'], 'the claim is the only API call: %r' % [c[0] for c in calls]
assert calls[0][1].endswith('/git/refs') and calls[0][2]['sha'] == 'basetipsha', 'on a commit the remote already has'
assert len(pushed) == 1 and '--force' in pushed[0], 'and the push that follows carries this call\\'s lock commit over it'
assert any('lockcommit' in str(x) for x in pushed[0]), 'the pushed sha is the lock commit'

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

calls[:] = []
pushed[:] = []
RAISE[0] = None
PUSH_RC[0] = 1
ok, why = land.push_lock_ref('.', 'lockcommit', tok='t0ken')
assert ok is False, 'a push that fails after the claim is a fault, not a take'
assert any(c[0] == 'DELETE' for c in calls), 'and the ref this call claimed is handed back'

# The claim window: a ref on the tip carries a merge message, and the wait must not call that a dead holder.
identity = land.parse_lock_message('land lock 2026-12-29T01:00:00Z by w13/round-16041 unit page pid 4242 run abc123')
assert identity['lane'] == 'w13/round-16041' and identity['pid'] == 4242 and identity['run'] == 'abc123', \\
    'a lock message still names its lane, pid and run after the push: %r' % (identity,)
assert land.lock_identity_present('land lock 2026-12-29T01:00:00Z by w13/round-16041 unit page pid 4242 run abc123')
assert not land.lock_identity_present('Merge pull request: Round 16041: a claim before the pack')

seen = []
class Holder(object):
    def __init__(self, message):
        self.message = message
def api_for(message):
    def fake(method, path, body=None, tok=None, quiet=False):
        seen.append((method, path))
        if path.endswith('/git/ref/locks/land'):
            return {'object': {'sha': 'deadbeef'}}
        return {'message': message, 'committer': {'date': '2026-12-29T01:00:00Z'}}
    return fake
land.api = api_for('Merge pull request: Round 16041: a claim before the pack')
assert land.break_if_abandoned('.', 't0ken') is False, 'a ref with no lock identity is a claim being written, never a corpse'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the ref is claimed before the pack');
