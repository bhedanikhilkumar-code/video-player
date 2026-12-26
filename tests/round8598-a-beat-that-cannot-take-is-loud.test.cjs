// Round 8598 (worker 4, from main's evidence in the wild). round10115 landed with "the lock heartbeat did not take (HTTP Error 422)"
// and its merge completed - but the lock then looked abandoned, and w8 waited on it, saw it stale at 32 s, broke it and took it. That
// is the exact collision the heartbeat exists to prevent, one merge ordering away from losing a landing.
//
// A beat that cannot take now says LOCK NOT BEATING and what it costs, and it names the step: a 422 from creating the beat commit and
// a 422 from re-pointing the ref are different faults, and a bare code does not say which one a lane is looking at. The "Reference does
// not exist" 422 keeps its own sentence, because that one means the ref is gone rather than that the beat failed against a ref that is
// there.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const py = `
import sys, json, io, contextlib, urllib.error
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
def drive(fake):
    m.api = fake
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        r = m.heartbeat_once('tok', 'w4', 'tree')
    return [r, buf.getvalue().strip()]
def boom(code, body):
    def f(method, path_, b=None, tok=None):
        raise urllib.error.HTTPError('u', code, 'x', {}, io.BytesIO(body.encode()))
    return f
out['commit_fail'] = drive(boom(422, '{"message":"Tree SHA does not exist"}'))
def ref_fail(method, path_, b=None, tok=None):
    if method == 'POST':
        return {'sha': 'fresh'}
    raise urllib.error.HTTPError('u', 422, 'x', {}, io.BytesIO(b'{"message":"Update is not a fast forward"}'))
out['ref_fail'] = drive(ref_fail)
def gone(method, path_, b=None, tok=None):
    if method == 'POST':
        return {'sha': 'fresh'}
    raise urllib.error.HTTPError('u', 422, 'x', {}, io.BytesIO(b'{"message":"Reference does not exist"}'))
out['gone'] = drive(gone)
def gone_twice(method, path_, b=None, tok=None):
    # The commit is created and the ref is gone, and taking it back fails too - the case where this landing really has lost
    # the lock, which is the only one that ends the beat with the marker.
    if method == 'POST' and path_.endswith('/git/commits'):
        return {'sha': 'fresh'}
    raise urllib.error.HTTPError('u', 422, 'x', {}, io.BytesIO(b'{"message":"Reference does not exist"}'))
out['gone_twice'] = drive(gone_twice)
print(json.dumps(out))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.match(r.commit_fail[1], /LOCK NOT BEATING - creating the beat commit failed \(http 422: \{"message":"Tree SHA does not exist"\}\)/,
  'the commit step is named, with the API body: ' + JSON.stringify(r.commit_fail[1]));
assert.match(r.commit_fail[1], /no longer has exclusivity/, 'and what the failure costs: ' + JSON.stringify(r.commit_fail[1]));
assert.match(r.ref_fail[1], /LOCK NOT BEATING - re-pointing the lock ref failed/, 'the ref step is named separately: ' + JSON.stringify(r.ref_fail[1]));
assert.match(r.ref_fail[1], /stale within \d+ s and may break it/, 'with the staleness window in the sentence: ' + JSON.stringify(r.ref_fail[1]));
// Round N (worker 4), from main: a ref deleted under a beat is taken again rather than given up on - a ref that is gone is
// a ref nobody holds, and taking it back costs one call where stopping cost the whole landing. So a 422 "Reference does not
// exist" whose re-take succeeds returns the fresh commit and says what happened, and only a re-take that also fails ends the
// beat with the marker. The old expectation here - 'gone' on the first 422 - described the behaviour before the re-take.
assert.equal(r.gone[0], 'fresh', 'a ref deleted under a beat is taken again, so the beat goes on: ' + JSON.stringify(r.gone));
assert.match(r.gone[1], /the lock ref was deleted while this landing held it/, 'and says it was deleted and taken again: ' + JSON.stringify(r.gone[1]));
assert.doesNotMatch(r.gone[1], /LOCK NOT BEATING/, 'without claiming the beat failed against a ref that is there: ' + JSON.stringify(r.gone[1]));
assert.equal(r.gone_twice[0], 'gone', 'a re-take that also fails ends the beat with the marker: ' + JSON.stringify(r.gone_twice));
assert.match(r.gone_twice[1], /the lock ref is gone \(http 422 Reference does not exist\) and could not be taken again/,
  'and says the landing no longer holds it: ' + JSON.stringify(r.gone_twice[1]));
console.log('round8598: a beat that cannot take says LOCK NOT BEATING, names the step, and says what it costs');
