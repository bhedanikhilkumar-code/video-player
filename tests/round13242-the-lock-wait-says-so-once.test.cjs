// Round 13242 (w19): a landing that waits for the lock says it once, instead of printing a refusal per attempt.
//
// acquire_lock creates the lock ref and waits when another lane holds it. Every attempt went through api(), which
// printed "POST /repos/.../git/refs was refused with http 422 ... Reference already exists" - thirty identical error
// lines for one polite wait. A lane read that as a loop and killed a landing that was working. The wait line already
// names the holder and the age, so the per-attempt refusal is what goes; a refusal that is not contention still speaks.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'lockwait-' + process.pid + '.py');
fs.writeFileSync(file, `
import contextlib, io, json, sys, time, urllib.error
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

out = {}

# A. the mechanism: a quiet call keeps a refusal off the log, a loud one prints it.
HEADERS = {'x-ratelimit-remaining': '4700'}

def refuse(*a, **k):
    raise urllib.error.HTTPError('https://api.github.com/x', 422, 'Unprocessable', HEADERS, io.BytesIO(b'{"message":"Reference already exists"}'))

real_urlopen = m.urllib.request.urlopen
m.urllib.request.urlopen = refuse
quiet_out = io.StringIO()
out['quiet_taken'] = True
try:
    with contextlib.redirect_stdout(quiet_out):
        try:
            m.api('POST', '/repos/x/git/refs', {'ref': 'refs/locks/land'}, tok='t', quiet=True)
        except urllib.error.HTTPError:
            pass
except TypeError:
    out['quiet_taken'] = False
loud_out = io.StringIO()
with contextlib.redirect_stdout(loud_out):
    try:
        m.api('POST', '/repos/x/git/refs', {'ref': 'refs/locks/land'}, tok='t')
    except urllib.error.HTTPError:
        pass
m.urllib.request.urlopen = real_urlopen
out['quiet_lines'] = [l for l in quiet_out.getvalue().splitlines() if l.strip()]
out['loud_lines'] = [l for l in loud_out.getvalue().splitlines() if l.strip()]

# B. the wait: a held lock produces one line naming the holder and the age, no refusal lines, and the lock is taken.
creates = []
state = {'attempts': 0}
def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if method == 'GET' and '/commits/' in path and 'refs' not in path:
        if body is None and 'd' * 40 in path:
            return {'message': 'land lock 2026-12-22T02:25:00Z by w6 unit all',
                    'committer': {'date': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() - 3))}}
        return {'commit': {'tree': {'sha': 'b' * 40}}, 'message': 'x', 'committer': {'date': '2026-12-22T02:25:00Z'}}
    if method == 'POST' and path.endswith('/git/commits'):
        return {'sha': 'c' * 40}
    if method == 'POST' and path.endswith('/git/refs'):
        creates.append({'quiet': quiet})
        state['attempts'] += 1
        if state['attempts'] <= 3:
            raise urllib.error.HTTPError('https://api.github.com/x', 422, 'Unprocessable', HEADERS, io.BytesIO(b'{"message":"Reference already exists"}'))
        return {'ref': 'refs/locks/land'}
    if method == 'GET' and path.endswith('/git/ref/locks/land'):
        return {'object': {'sha': 'd' * 40}}
    if method == 'DELETE':
        return {}
    raise AssertionError('unexpected call %s %s' % (method, path))

m.api = fake_api
m.time.sleep = lambda s: None
m.start_heartbeat = lambda *a, **k: None
m.units_disjoint = lambda a, b: False
m.lock_stale = lambda held_at: False
m.lock_abandoned = lambda *a, **k: False
m.corpse_reclaimable = lambda *a, **k: False
m.lock_wait_budget = lambda spent: 60.0
m.stop = lambda code, why, extra=None: (_ for _ in ()).throw(AssertionError('stop(%s): %s' % (code, why)))
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    got = m.acquire_lock('t', 'w19', root='.', units={'w19'})
lines = [l for l in buf.getvalue().splitlines() if l.strip()]
out['took'] = bool(got)
out['waiting'] = [l for l in lines if 'the landing lock is held (' in l]
out['refusals'] = [l for l in lines if 'was refused with http' in l]
out['took_after'] = [l for l in lines if 'took the landing lock' in l]
out['creates'] = creates
out['all_lines'] = lines
print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

assert.equal(out.quiet_taken, true, 'api takes a quiet flag, so a wait can keep its refusals off the log');
assert.deepEqual(out.quiet_lines, [], 'a quiet call keeps its refusal off the log: ' + JSON.stringify(out.quiet_lines));
assert.equal(out.loud_lines.length, 1, 'and a loud call still prints it once: ' + JSON.stringify(out.loud_lines));
assert.ok(/was refused with http 422/.test(out.loud_lines[0] || ''), 'with the code in it: ' + JSON.stringify(out.loud_lines));

assert.ok(out.took, 'the landing takes the lock once the holder lets go: ' + JSON.stringify(out.all_lines));
assert.equal(out.waiting.length, 1, 'it says once that it is waiting: ' + JSON.stringify(out.all_lines));
assert.ok(/by w6/.test(out.waiting[0] || ''), 'naming the holder: ' + JSON.stringify(out.waiting));
assert.ok(/\d+ s/.test(out.waiting[0] || ''), 'and its age: ' + JSON.stringify(out.waiting));
assert.deepEqual(out.refusals, [], 'and it does not print a refusal for every attempt it makes while it waits: ' + JSON.stringify(out.refusals));
assert.equal(out.took_after.length, 1, 'and it says when the wait ended: ' + JSON.stringify(out.all_lines));
assert.ok(out.creates.length === 4, 'four attempts were made: ' + JSON.stringify(out.creates));
assert.ok(out.creates.every((c) => c.quiet === true), 'and every lock create is quiet, so nothing prints per attempt: ' + JSON.stringify(out.creates));

console.log('PASS a landing that waits for the lock says so once, with the holder and the age, and prints no refusal per attempt');
