// Round 8585 (worker 4, from w13). "THE LOCK IS STILL HELD after the release call" printed on a landing that had already committed and
// merged, in the same words as the case where nothing had been committed. A line that reads like a failure when the round is in
// teaches lanes to ignore the one line that matters, and this one is worth reading: a held lock costs the next lane a wait.
//
// Driven against a stand-in API: the release call and the read-back are faked so the "still held" branch is reached without a network
// call, once with a landed round and once without, and the two sentences are compared.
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

# The delete fails silently and the read-back says the ref is still there: the branch a lane reads.
# Round 11128: the read-back now asks whose lock survived, by reading the commit the ref points at (round 8694), so the
# stand-in has to answer that too and the call has to name its lane - without either, the verdict cannot tell this
# round's own lock from another lane's and correctly falls through to "names no lane".
def fake_api(method, path, body=None, tok=None):
    if method == 'GET' and '/git/commits/' in path:
        return {'message': 'landing lock for tests by w4'}
    if method == 'GET':
        return {'object': {'sha': 'deadbeef'}}
    raise urllib.error.HTTPError('u', 422, 'Unprocessable Entity', {}, io.BytesIO(b''))
m.api = fake_api

out = {}
for name, landed in (('landed', 'commit abc1234 and merge def5678'), ('unlanded', None)):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        # Round N (worker 4), from main: one-shot per process (round 11941), so each case in this guard clears the flag -
        # otherwise every case after the first returns True without reading the ref back or printing a line.
        m._RELEASED = False
        ok = m.release_lock('tok', landed=landed, lane='w4')
    out[name] = {'ok': ok, 'said': buf.getvalue().strip()}
print(json.dumps(out))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// A landing that is in says so, in the same sentence as the held lock.
assert.equal(r.landed.ok, false, 'the release still reports that it did not take');
assert.match(r.landed.said, /the lock is still held - but commit abc1234 and merge def5678 is already in, so nothing was lost by this/,
  'and says the round is in: ' + JSON.stringify(r.landed.said));
assert.match(r.landed.said, /It costs the next lane a wait of up to \d+ s/, 'and what it does cost, which is the next lane: ' + JSON.stringify(r.landed.said));
assert.doesNotMatch(r.landed.said, /THE LOCK IS STILL HELD/, 'and does not shout failure at a lane whose round landed: ' + JSON.stringify(r.landed.said));

// A release with nothing landed keeps the old, loud line, because then it is a failure.
assert.match(r.unlanded.said, /THE LOCK IS STILL HELD after the release call/, 'an unlanded release is still loud: ' + JSON.stringify(r.unlanded.said));
assert.doesNotMatch(r.unlanded.said, /nothing was lost/, 'and claims nothing was in: ' + JSON.stringify(r.unlanded.said));

console.log('round8585: the lock line says whether the landing was in, and only shouts when nothing was');
