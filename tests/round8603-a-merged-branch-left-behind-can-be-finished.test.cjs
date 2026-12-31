// Round 8603: a landing's last steps run after the merge, so a call killed there leaves a merged branch on origin. Two lanes hit
// it tonight. This checks the resume step deletes a branch only when git says it is merged, refuses one that is not, and treats a
// branch that is already gone as nothing to do. It drives the real resume_tail with a synthetic API, so the assertions are about
// what it does and what it says, not about the shape of the code.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, io, json, contextlib, urllib.error, importlib.util
sys.path.insert(0, 'scripts')
spec = importlib.util.spec_from_file_location('rt', 'scripts/resume-tail.py')
rt = importlib.util.module_from_spec(spec); spec.loader.exec_module(rt)

def http(code, body='{}'):
    return urllib.error.HTTPError('https://api.github.com/x', code, 'err', {}, io.BytesIO(body.encode()))

def run(branch_exists, compare_status, delete_ok=True):
    calls = []
    state = {'there': branch_exists}
    def fake_api(method, path, body=None, tok=None):
        calls.append(method + ' ' + path)
        if method == 'GET' and '/git/ref/heads/' in path:
            if not state['there']: raise http(404)
            return {'object': {'sha': 'b' * 40}}
        if method == 'GET' and '/compare/' in path:
            if compare_status == '404': raise http(404)
            return {'status': compare_status}
        if method == 'DELETE':
            if not delete_ok: raise http(422, '{"message":"Unprocessable Entity"}')
            state['there'] = False
            return {}
        return {}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        ok = rt.resume_tail('token', 'w4/round8600-probe', api=fake_api)
    return {'ok': ok, 'printed': buf.getvalue(), 'calls': calls}

print(json.dumps({
    'merged': run(True, 'ahead'),
    'behind': run(True, 'behind'),
    'diverged': run(True, 'diverged'),
    'gone': run(False, None),
    'delete_fails': run(True, 'identical', delete_ok=False),
    'no_history': run(True, '404'),
}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'}).trim().split('\n').pop());

// 1. Merged: deleted, and the read-back proves it.
assert.strictEqual(r.merged.ok, true, 'a merged branch was not cleaned up');
assert.ok(r.merged.calls.some((c) => c.startsWith('DELETE')), 'no delete was issued for a merged branch: ' + r.merged.calls.join(', '));
assert.ok(/now deleted/.test(r.merged.printed), 'the deletion is not reported: ' + r.merged.printed);
console.log('PASS a merged branch is deleted and read back: ' + r.merged.printed.trim());

// 2. Not merged: refused, and nothing deleted.
// Round 8682: the compare is BRANCH...main, so "ahead" means main is ahead of the branch - merged. "behind" and "diverged" are the
// unmerged shapes. The first version had these the wrong way round and this test agreed with it; a real leftover caught both.
for (const status of ['behind', 'diverged']) {
  const one = r[status];
  assert.strictEqual(one.ok, false, status + ' was treated as done');
  assert.ok(!one.calls.some((c) => c.startsWith('DELETE')), status + ' issued a delete: ' + one.calls.join(', '));
  assert.ok(new RegExp('compares as ' + status).test(one.printed), 'the refusal does not name the compare status: ' + one.printed);
}
console.log('PASS a branch that is behind or diverged from main is refused and left alone');

// 3. The accepting cases: already gone, and a delete that answers 422.
assert.strictEqual(r.gone.ok, true, 'a branch that is already gone was not treated as nothing to do');
assert.strictEqual(r.delete_fails.ok, false, 'a delete that answered 422 was treated as done');
console.log('PASS a branch already gone is nothing to do, and a delete that answers 422 is not reported as success');

// 4. Round 8684: a branch with no common history with main makes the compare answer 404. That is the refusal case reached by another
//    route, and the first version let the traceback out instead of saying so.
assert.strictEqual(r.no_history.ok, false, 'a branch with no shared history was treated as merged');
assert.ok(!r.no_history.calls.some((c) => c.startsWith('DELETE')), 'it issued a delete for a branch with no shared history');
assert.ok(/shares no history with main/.test(r.no_history.printed), 'the refusal does not say why: ' + r.no_history.printed);
console.log('PASS a branch with no shared history is refused by name and left alone');
