// Round 8603: the release's 422 does not say which fault it is - w13 saw the generic "Unprocessable Entity", 8592 saw "Reference
// does not exist", w2's heartbeat saw "Reference cannot be updated". Three bodies for one status code, so the code cannot key on the
// text. What it can do is stop calling it a failure before the read-back has spoken: a delete that answers 422 and leaves no ref
// behind did what it was asked. This drives the real release_lock with three synthetic outcomes and reads the lines it prints.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, io, json, contextlib, urllib.error
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

def run(delete_fails, ref_survives):
    def fake_api(method, path, body=None, tok=None):
        if method == 'DELETE':
            raise urllib.error.HTTPError('https://api.github.com' + path, 422, 'Unprocessable Entity', {}, io.BytesIO(b'{"message":"Unprocessable Entity","status":"422"}'))
        if method == 'GET':
            if ref_survives:
                # A real ref read answers with the ref and the commit it points at, and the release reads that commit to see
                # whose lock survived - so the fake answers both, and names this lane, which is the case the guard is about.
                if path.endswith('/git/ref/locks/land'):
                    return {'ref': 'refs/locks/land', 'object': {'sha': 'lockcommit'}}
                return {'message': 'land lock 2026-12-19T00:00:00Z by w4 unit all'}
            raise urllib.error.HTTPError('https://api.github.com' + path, 404, 'Not Found', {}, io.BytesIO(b'{"message":"Not Found"}'))
        return {}
    real = m.api
    m.api = fake_api
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            # Round N (worker 4), from main: release_lock is one-shot per process - the explicit release marks itself done so
            # the atexit one skips (round 11941). A guard driving two releases in one process must clear that flag, or its
            # second case is a silent True with no read-back and no line.
            m._RELEASED = False
            ok = m.release_lock('token', landed='abc123', lane='w4')
    finally:
        m.api = real
    return {'printed': buf.getvalue(), 'ok': ok}

print(json.dumps({'gone': run(True, False), 'held': run(True, True)}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'}).trim().split('\n').pop());

// 1. A 422 whose read-back finds the ref gone is a release, said once and not as a failure.
assert.strictEqual(r.gone.ok, true, 'a 422 with the ref gone did not count as released');
assert.ok(/released the landing lock|landing lock is released/.test(r.gone.printed), 'the release is not reported: ' + r.gone.printed);
assert.ok(!/release call failed/i.test(r.gone.printed), 'it still printed a failure for a release that worked: ' + r.gone.printed);
assert.ok(r.gone.printed.trim().split('\n').length === 1, 'it printed more than one line for a clean release: ' + r.gone.printed);
console.log('PASS a 422 whose read-back finds the ref gone prints one line and no failure: ' + r.gone.printed.trim());

// 2. A 422 whose read-back finds the ref still there keeps the loud line, and says what the call answered.
assert.strictEqual(r.held.ok, false, 'a lock still held reported success');
assert.ok(/still held|did not take/i.test(r.held.printed), 'the held lock is not loud: ' + r.held.printed);
assert.ok(/Unprocessable Entity|422/.test(r.held.printed), 'the held lock does not say what the call answered: ' + r.held.printed);
console.log('PASS a 422 whose ref survives keeps the loud line and names the answer');
