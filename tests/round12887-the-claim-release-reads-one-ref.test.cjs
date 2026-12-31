// GUARD-BUDGET: 20 s - one python driver with fake API answers, and it finishes in about 1 s.
//
// Round 12887 (w4): the claim release reads one ref, and api() does not sleep through a long rate limit.
//
// Measured at 03:46: the claim release cost 11.5 s of a 36.1 s finish, seven times everything else in the tail, because
// clearing a claim read EVERY claim ref to prove the delete had worked. And a finish that printed every phase by 44 s then
// said nothing for 74 seconds, which is api() sleeping out two rate limits of up to 60 s in place.
//
// The proof has to stay a proof: a claim is gone when its own ref answers 404, and it survives when the ref answers 200 -
// reading one ref proves exactly what reading every ref proved about that number.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import contextlib, importlib.util, io, json, time, urllib.error

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
real_api = land.api   # the fakes below replace land.api; the rate-limit cases need the real one back

# 1. clearing a claim proves with the claim's own ref: no every-ref read, and a 404 after the delete is success
paths = []
state = {'present': True}
def fake_api(method, path, tok=None, **kw):
    paths.append((method, path))
    if method == 'DELETE':
        state['present'] = False
        return {}
    if method == 'GET':
        if state['present']:
            return {'ref': 'refs/claims/900101', 'message': 'number 900101 claimed x by w4 - a round'}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, io.BytesIO(b'{}'))
    return {}
land.api = fake_api
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ok = land.clear_own_claim('tok', 900101, 'w4')
out['clear_ok'] = ok
out['clear_paths'] = [p for _, p in paths]
out['read_every_ref'] = any('matching-refs' in p for _, p in paths)
out['single_ref_get'] = any(m == 'GET' and p.endswith('/claims/900101') for m, p in paths)

# 2. a claim that survives the delete is still reported, so the proof was not weakened
paths2 = []
def fake_api_survives(method, path, tok=None, **kw):
    paths2.append((method, path))
    if method == 'DELETE':
        return {}
    return {'ref': 'refs/claims/900102', 'message': 'number 900102 claimed x by w4 - a round'}
land.api = fake_api_survives
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ok2 = land.clear_own_claim('tok', 900102, 'w4')
out['survivor_ok'] = ok2
out['survivor_said'] = 'FAILED CLEANUP' in buf.getvalue()

# 3. a rate limit that resets beyond the cap is reported, not slept through - and it does not take 60 s to find out
waited = []
class Headers(dict):
    pass
def fake_urlopen(req, timeout=None):
    h = Headers({'x-ratelimit-remaining': '0', 'x-ratelimit-reset': str(int(time.time()) + 2400)})
    raise urllib.error.HTTPError(req.full_url, 403, 'Forbidden', h, io.BytesIO(b'{"message": "API rate limit exceeded"}'))
land.api = real_api
land.urllib.request.urlopen = fake_urlopen
land.time.sleep = lambda s: waited.append(s)
buf = io.StringIO()
start = time.time()
raised = False
with contextlib.redirect_stdout(buf):
    try:
        land.api('GET', '/repos/x/y', tok='tok')
    except urllib.error.HTTPError:
        raised = True
out['long_raised'] = raised
out['long_slept'] = sum(waited)
out['long_said'] = 'resets in' in buf.getvalue()

# 3b. Round 16924 (w4): a rate limit that resets inside the cap is waited out, and the same request is sent again.
# The case above proves a long limit is a number rather than a sleep; this proves the wait itself still works, because a handler
# that only refuses is as broken as one that only sleeps.
calls = {'n': 0}
def fake_urlopen_short(req, timeout=None):
    calls['n'] += 1
    if calls['n'] == 1:
        h = Headers({'x-ratelimit-remaining': '0', 'x-ratelimit-reset': str(int(time.time()) + 5)})
        raise urllib.error.HTTPError(req.full_url, 403, 'Forbidden', h, io.BytesIO(b'{"message": "API rate limit exceeded"}'))
    class R:
        headers = {}
        def read(self):
            return b'{"ok": true}'
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False
    return R()
land.urllib.request.urlopen = fake_urlopen_short
waited2 = []
land.time.sleep = lambda s: waited2.append(s)
buf2 = io.StringIO()
with contextlib.redirect_stdout(buf2):
    res2 = land.api('GET', '/repos/x/y', tok='tok')
out['short_ok'] = res2 == {'ok': True}
out['short_calls'] = calls['n']
out['short_slept'] = waited2
out['short_said'] = 'rate limit' in buf2.getvalue()

# 4. a permission 403 - no rate-limit signal at all - is not retried and not slept through either
waited.clear()
def fake_urlopen_perm(req, timeout=None):
    raise urllib.error.HTTPError(req.full_url, 403, 'Forbidden', Headers({}), io.BytesIO(b'{"message": "Resource not accessible"}'))
land.api = real_api
land.urllib.request.urlopen = fake_urlopen_perm
raised2 = False
with contextlib.redirect_stdout(io.StringIO()):
    try:
        land.api('GET', '/repos/x/y', tok='tok')
    except urllib.error.HTTPError:
        raised2 = True
out['perm_raised'] = raised2
out['perm_slept'] = sum(waited)

print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.clear_ok, true, 'a claim whose ref answers 404 after the delete is released');
assert.equal(r.read_every_ref, false, 'clearing one claim does not read every claim ref: ' + JSON.stringify(r.clear_paths));
assert.equal(r.single_ref_get, true, 'it proves with the claim own ref: ' + JSON.stringify(r.clear_paths));
assert.equal(r.survivor_ok, false, 'a claim that survives the delete still fails the cleanup');
assert.equal(r.survivor_said, true, 'and still says FAILED CLEANUP, so the proof is not weaker than before');
assert.equal(r.long_raised, true, 'a rate limit that resets beyond the cap stops the call');
assert.equal(r.long_slept, 0, 'and does not sleep through it: ' + r.long_slept);
assert.equal(r.long_said, true, 'and prints the reset it saw');
assert.equal(r.short_ok, true, 'a rate limit inside the cap is waited out and the same request sent again');
assert.equal(r.short_calls, 2, 'the request was sent twice: ' + String(r.short_calls));
assert.ok(r.short_slept.length === 1 && r.short_slept[0] > 3 && r.short_slept[0] <= 5,
  'and it sleeps the reset it was told, not a fixed pause: ' + JSON.stringify(r.short_slept));
assert.equal(r.short_said, true, 'saying what it is doing rather than sleeping silently');
assert.equal(r.perm_raised, true, 'a permission 403 is not retried');
assert.equal(r.perm_slept, 0, 'and is not slept through: ' + r.perm_slept);

console.log('round 12887: the claim release reads one ref, and a long rate limit is a number rather than a sleep');
