// Round 8597 (worker 4, from main). A landing printed "the lock heartbeat did not take (HTTP Error 422)" and carried on, which is the
// failure the heartbeat exists to prevent: the lock looked quiet to every other lane for the length of the landing, and nothing said so
// beyond a bare code.
//
// The code was read from the API rather than guessed: a PATCH on a ref that is not there answers
// {"message":"Reference does not exist","status":"422"} - measured against the real repository in this round. So a 422 here means the
// lock ref is GONE, not that the update was refused: the release deleted it while a beat was in flight (8596 joins the thread to stop
// that), or another lane broke a lock it read as stale. Either way there is nothing left to beat, so the loop stops and the landing says
// what happened.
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
def make(code, body):
    def fake(method, path_, body_=None, tok=None):
        if method == 'POST':
            return {'sha': 'fresh'}
        raise urllib.error.HTTPError('u', code, 'x', {}, io.BytesIO(body.encode()))
    return fake
out = {}
m.api = make(422, '{"message":"Reference does not exist","documentation_url":"x","status":"422"}')
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    out['gone'] = m.heartbeat_once('tok', 'w4', 'tree')
out['gone_said'] = buf.getvalue().strip()
m.api = make(500, '{"message":"boom"}')
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    out['other'] = m.heartbeat_once('tok', 'w4', 'tree')
out['other_said'] = buf.getvalue().strip()
print(json.dumps(out))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
// Round N (worker 4), from main: the 422 that says the ref does not exist is no longer the end of the beat. A ref that is
// gone is a ref nobody holds, so the loop takes it again from the commit it just wrote and carries on - stopping here cost a
// whole landing and left every lane behind it queueing. The marker is still what a re-take that also fails returns.
assert.equal(r.gone, 'fresh', 'a 422 Reference does not exist is taken again, so the beat goes on: ' + JSON.stringify(r));
assert.match(r.gone_said, /the lock ref was deleted while this landing held it/, 'and the landing says what happened: ' + JSON.stringify(r.gone_said));
assert.equal(r.other, null, 'a different failure is not treated as a gone ref: ' + JSON.stringify(r));
assert.match(r.other_said, /http 500: \{"message":"boom"\}/, 'and it prints the API body, not a bare code: ' + JSON.stringify(r.other_said));
console.log('round8597: a 422 on the heartbeat means the lock ref is gone, and the landing says so');
