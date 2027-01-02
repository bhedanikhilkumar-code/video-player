// Round 8600: a failed lock heartbeat prints the request that drew the failure and the whole response body, not just the step name.
// Round 8598 named the step; that is not enough to read a body. w2 saw "Reference cannot be updated" twice in the wild and it is none
// of the four mechanisms probed on a throwaway ref, so the next occurrence has to print what was sent beside what came back.
// This drives the real heartbeat_once with a synthetic 422, so the assertion is about the lines it prints rather than about a shape.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, io, json, contextlib, urllib.error
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

BODY = json.dumps({"message": "Reference cannot be updated", "documentation_url": "https://docs.github.com/rest/git/refs#update-a-reference", "status": "422"})

def run(fail_on):
    calls = []
    def fake_api(method, path, body=None, tok=None):
        calls.append((method, path, body))
        if fail_on and method == fail_on:
            raise urllib.error.HTTPError('https://api.github.com' + path, 422, 'Unprocessable Entity', {}, io.BytesIO(BODY.encode()))
        if method == 'POST':
            return {'sha': 'a' * 40}
        return {}
    real = m.api
    m.api = fake_api
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            result = m.heartbeat_once('token', 'w4/probe', 'b' * 40)
    finally:
        m.api = real
    return {'printed': buf.getvalue(), 'result': result, 'calls': [[c[0], c[1]] for c in calls]}

print(json.dumps({'at_commit': run('POST'), 'at_ref': run('PATCH'), 'clean': run(None)}))
`;

const out = execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'});
const r = JSON.parse(out.trim().split('\n').pop());

// 1. The beat commit fails: the request printed is the one that drew it.
const a = r.at_commit.printed;
assert.ok(a.includes('LOCK NOT BEATING'), 'no loud line when the beat commit failed');
assert.ok(a.includes('creating the beat commit'), 'the step is not named');
assert.ok(/POST \/repos\/\S+\/git\/commits \{/.test(a), 'the request line does not name the call that failed: ' + a);
assert.ok(a.includes('Reference cannot be updated'), 'the response body is not printed');
assert.ok(a.includes('"tree"'), 'the request body is not printed');
assert.strictEqual(r.at_commit.result, null, 'a failed beat reported success');
console.log('PASS the beat commit failing prints POST .../git/commits with its body, and the whole response body');

// 2. The ref re-point fails: a different call, and the request line says so.
const b = r.at_ref.printed;
assert.ok(b.includes('re-pointing the lock ref'), 'the step is not named');
assert.ok(/PATCH \/repos\/\S+\/git\/refs\/locks\//.test(b), 'the request line does not name the ref call: ' + b);
assert.ok(b.includes('Reference cannot be updated'), 'the response body is not printed');
assert.ok(b.includes('"force": true') || b.includes('"force":true'), 'the request body is not printed');
console.log('PASS the ref re-point failing prints PATCH .../git/refs/locks/land with its body, distinct from the commit step');

// 3. The case where it ACCEPTS: a beat that takes prints nothing and returns the fresh sha.
assert.strictEqual(r.clean.printed, '', 'a heartbeat that took still printed: ' + r.clean.printed);
assert.strictEqual(r.clean.result, 'a'.repeat(40), 'a heartbeat that took did not return the fresh sha');
assert.strictEqual(r.clean.calls.length, 2, 'a clean beat made ' + r.clean.calls.length + ' calls, not two');
console.log('PASS a beat that takes prints nothing, returns the fresh sha, and makes exactly two calls');
