// Round 11226 (worker 4, from w2's landing). refs/claims/11224 was still on the remote after the round merged as 94aec360,
// and the reason is plain once it is looked for: nothing in the landing path ever deleted a claim. Every lane had been
// deleting its own by hand, and a call killed at the wall left one behind. A claim that outlives its landing is not
// bookkeeping: no landing can match it, so the allocator skips that number forever - which is how eleven numbers became
// unallocatable tonight.
//
// The merge has already happened when the cleanup runs, so a claim that survives does not mean the landing failed. It
// means the number is still held by a round that is on main, and the call has to say so rather than print a success. The
// delete is verified by reading the refs back, because a 422 at that moment is a delete racing the ref, not a refusal.
//
// The second half is w2's allocator point: --number printed a number w16 had already claimed, so this also pins that the
// claim list is read on every call rather than carried from an earlier one.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, contextlib, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'claim-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    const answer = out.filter((l) => l.trim().startsWith('{')).pop();
    return JSON.parse(answer);
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

// A stand-in API whose claim ref can be deleted, kept, or answered with 422 while the ref is already gone.
const API = `
def fake_api_factory(delete_code=204, survives=False, holder='w4'):
    def fake_api(method, p, body=None, tok=None, quiet=False):
        if method == 'DELETE':
            if delete_code and delete_code >= 400:
                raise urllib.error.HTTPError(p, delete_code, 'Unprocessable Entity', {}, io.BytesIO(b''))
            return {}
        if '/git/refs/' in p:
            # Round 13117 (w13): clear_own_claim stopped listing every claim and now reads one ref
            # (GET git/refs/claims/<n>), so a stub that only answered matching-refs let a surviving claim look gone and
            # the call took the success path. This is the ref the code actually asks for.
            if survives:
                return {'ref': 'refs/claims/11226', 'object': {'sha': 'aa11226'}}
            raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
        if '/matching-refs/' in p:
            if survives:
                return [{'ref': 'refs/claims/11226', 'object': {'sha': 'aa11226'}}]
            return []
        if '/git/commits/' in p:
            return {'message': 'number 11226 claimed 2026-12-17T12:00:00Z by %s - a round' % holder,
                    'committer': {'date': '2026-12-17T12:00:00Z'}}
        raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
    return fake_api
`;

const gone = py(API + `
m.api = fake_api_factory()
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ok = m.clear_own_claim('tok', '11226', 'w4/11226-the-claim-goes-with-the-landing')
print(json.dumps({'ok': ok, 'said': buf.getvalue()}))
`);
assert.equal(gone.ok, true, 'a claim that is deleted and read back gone is cleared: ' + JSON.stringify(gone));
assert.match(gone.said, /released the claim on 11226/, 'and the desk says it read the refs back: ' + gone.said);

const survived = py(API + `
m.api = fake_api_factory(survives=True)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ok = m.clear_own_claim('tok', '11226', 'w4')
print(json.dumps({'ok': ok, 'said': buf.getvalue()}))
`);
assert.equal(survived.ok, false,
  'a claim still on the remote after the merge is a failure of the call: ' + JSON.stringify(survived));
assert.match(survived.said, /FAILED CLEANUP/,
  'and it is reported as a failed cleanup rather than a quiet success: ' + survived.said);
assert.match(survived.said, /refs\/claims\/11226/, 'and names the ref a lane has to delete: ' + survived.said);

const raced = py(API + `
m.api = fake_api_factory(delete_code=422)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ok = m.clear_own_claim('tok', '11226', 'w4')
print(json.dumps({'ok': ok, 'said': buf.getvalue()}))
`);
assert.equal(raced.ok, true, 'a 422 whose ref is gone is the delete racing the ref, not a failure: ' + JSON.stringify(raced));

// w2's point, pinned: the allocator reads the claims on the call it makes, so a number claimed after an earlier call is
// skipped by the next one. A cached list would pass a single call and fail here.
const fresh = py(`
state = {'claimed': set()}
def fake_api(method, p, body=None, tok=None, quiet=False):
    if '/matching-refs/' in p:
        return [{'ref': 'refs/claims/%s' % n, 'object': {'sha': 'aa' + n}} for n in sorted(state['claimed'])]
    if '/git/commits/' in p and '/commits/main-sha' not in p:
        return {'message': 'number %s claimed 2026-12-17T12:00:00Z by w16 - a round' % p.rsplit('/', 1)[-1][2:],
                'committer': {'date': '2026-12-17T12:00:00Z'}}
    if p.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'main-sha'}}
    if p.endswith('/commits/main-sha'):
        return {'commit': {'tree': {'sha': 'tree-sha'}}}
    if method == 'POST' and p.endswith('/git/commits'):
        return {'sha': 'claim-sha'}
    if method == 'POST' and p.endswith('/git/refs'):
        state['claimed'].add(body['ref'].rsplit('/', 1)[-1])
        return {}
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
m.highest_round = lambda root, git=None: 11224
m.ledger_numbers_at = lambda root, ref='origin/main': set()
class R:
    returncode = 0
    stdout = ''
    stderr = ''
class S:
    @staticmethod
    def run(*a, **k):
        return R()
m.subprocess = S
first = m.number_sentence('.', 'tok', 'w4').split(chr(10))[0]
state['claimed'].add('11225')
second = m.number_sentence('.', 'tok', 'w4').split(chr(10))[0]
print(json.dumps({'first': first, 'second': second}))
`);
assert.equal(fresh.first, '11225', 'the first call hands out the next free number: ' + JSON.stringify(fresh));
assert.equal(fresh.second, '11226',
  'and a number claimed between two calls is skipped by the second, so the claim list is read per call: ' + JSON.stringify(fresh));

console.log('round11226: the claim goes with the landing, and the allocator reads the claims on every call');
