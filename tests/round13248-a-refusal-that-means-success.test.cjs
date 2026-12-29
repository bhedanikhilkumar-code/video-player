// Round 13248 (w19): a refusal that means "already in the state I wanted" is a success, not a fault.
//
// Three lines, one rule, all from main and from my own 13242 landing at 09:14:
//   - a wait that gives up on the landing lock must say why, and whether its holder was alive and working or had gone
//     quiet. w4's 09:10 wait printed nine 422 refusals, then one waiting line with an age that went 13 s then 12 s, then
//     gave up after 41 s without ever saying the holder was re-taking the lock, which is the fact that mattered;
//   - the probe that finds the lock free printed "GET ... was refused with http 404", when 404 is the answer;
//   - the delete of a branch the merge already removed printed "DELETE ... was refused with http 422", when that is the
//     state the landing wanted.
// A reader who sees refusals on paths that succeeded learns to skim refusals, and that is how the real one gets missed.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'alreadystate-' + process.pid + '.py');
fs.writeFileSync(file, `
import contextlib, io, json, time, urllib.error
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

HEADERS = {'x-ratelimit-remaining': '4700'}
REAL_API = m.api
out = {}

def attempt(fn):
    try:
        return fn()
    except Exception as e:
        return {'error': type(e).__name__ + ': ' + str(e)[:200]}

def refusal(code, msg):
    raise urllib.error.HTTPError('https://api.github.com/x', code, 'x', HEADERS, io.BytesIO(('{"message":"%s"}' % msg).encode()))

# A. the wait that gives up says whether its holder was alive. change_at=None means one holder that never moved.
def drive(change_at):
    creates = []
    seen = {'n': 0}
    def fake_api(method, path, body=None, tok=None, quiet=False):
        if method == 'GET' and path.endswith('/git/ref/heads/main'):
            return {'object': {'sha': 'a' * 40}}
        if method == 'POST' and path.endswith('/git/commits'):
            return {'sha': 'c' * 40}
        if method == 'POST' and path.endswith('/git/refs'):
            creates.append({'quiet': quiet})
            seen['n'] += 1
            refusal(422, 'Reference already exists')
        if method == 'GET' and path.endswith('/git/ref/locks/land'):
            moved = change_at is not None and seen['n'] >= change_at
            return {'object': {'sha': ('e' * 40) if moved else ('d' * 40)}}
        if method == 'GET' and '/commits/' in path:
            if 'a' * 40 in path:
                return {'tree': {'sha': 'b' * 40}, 'commit': {'tree': {'sha': 'b' * 40}}, 'message': 'main'}
            return {'message': 'land lock 2026-12-22T03:25:00Z by w8/round-13202 unit all',
                    'committer': {'date': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() - 13))}}
        if method == 'DELETE':
            return {}
        raise AssertionError('unexpected call %s %s' % (method, path))
    ticks = [0.0]
    def mono():
        ticks[0] += 1.0
        return ticks[0]
    m.api = fake_api
    m.time.monotonic = mono
    m.time.sleep = lambda s: None
    m.start_heartbeat = lambda *a, **k: None
    m.units_disjoint = lambda a, b: False
    m.lock_stale = lambda held_at: False
    m.lock_abandoned = lambda *a, **k: False
    m.corpse_reclaimable = lambda *a, **k: False
    m.lock_wait_budget = lambda spent: 8.0
    m.branch_ref_present = lambda *a, **k: True
    stopped = {}
    def fake_stop(code, why, extra=None):
        stopped['code'] = code
        stopped['why'] = why
        raise RuntimeError('stopped')
    m.stop = fake_stop
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        try:
            m.acquire_lock('t', 'w19', root='.', units={'w19'})
        except RuntimeError:
            pass
    lines = [l for l in buf.getvalue().splitlines() if l.strip()]
    return {'why': stopped.get('why', ''), 'code': stopped.get('code'),
            'lines': lines,
            'waiting': [l for l in lines if 'the landing lock is held (' in l],
            'refusals': [l for l in lines if 'was refused with http' in l]}

out['retook'] = attempt(lambda: drive(3))
out['quiet_holder'] = attempt(lambda: drive(None))

# B. the free-lock probe: 404 is the answer, anything else still speaks. The real api() runs, so the printed line is
# the thing being tested rather than a flag a stub recorded.
def with_urlopen(code, fn):
    def fake_urlopen(*a, **k):
        raise urllib.error.HTTPError('https://api.github.com/x', code, 'x', HEADERS,
                                     io.BytesIO(b'{"message":"Not Found"}'))
    real = m.urllib.request.urlopen
    saved_api = m.api
    m.urllib.request.urlopen = fake_urlopen
    m.api = REAL_API
    try:
        printed = io.StringIO()
        with contextlib.redirect_stdout(printed):
            got = fn()
        return {'got': got, 'lines': [l for l in printed.getvalue().splitlines() if l.strip()]}
    finally:
        m.urllib.request.urlopen = real
        m.api = saved_api

out['free'] = attempt(lambda: with_urlopen(404, lambda: list(m.lock_is_held('t'))))
out['unreadable'] = attempt(lambda: with_urlopen(403, lambda: list(m.lock_is_held('t'))))

# C. the branch delete that has nothing to do is quiet, and one refused for another reason does not stop the landing.
out['drop422'] = attempt(lambda: with_urlopen(422, lambda: m.drop_stale_branch('t', 'w19-round13242')))
out['drop403'] = attempt(lambda: with_urlopen(403, lambda: m.drop_stale_branch('t', 'w19-round13242')))

# D. the claim probe and the merged branch: the claim is gone, and the branch is gone, and neither is a fault.
out['claim404'] = attempt(lambda: with_urlopen(404, lambda: m.claim_is_gone(13242, 't')))
out['claim403'] = attempt(lambda: with_urlopen(403, lambda: m.claim_is_gone(13242, 't')))
out['branch_gone'] = attempt(lambda: with_urlopen(404, lambda: m.drop_branch('t', 'w19-round13242', '.')))

print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

const retook = out.retook;
assert.ok(!retook.error, 'the wait that gives up can say which wait it was: ' + (retook.error || ''));
assert.ok(/took the lock again while this call waited/.test(retook.why || ''),
  'the wait that gives up says its holder took the lock again, so it is alive and working: ' + JSON.stringify(retook.why));
assert.ok(/alive and working/.test(retook.why || ''), 'in those words, so the lane knows to take the next window: ' + JSON.stringify(retook.why));
assert.ok(!/may be stuck/.test(retook.why || ''), 'and it does not also call a working holder stuck: ' + JSON.stringify(retook.why));
assert.equal(retook.code, 5, 'it is still the lock stop: ' + JSON.stringify(retook.code));

const quietHolder = out.quiet_holder;
assert.ok(!quietHolder.error, 'a holder that never moved is reported too: ' + (quietHolder.error || ''));
assert.ok(/did not take the lock again/.test(quietHolder.why || ''),
  'and a holder that never took it again is reported as possibly stuck, not alive: ' + JSON.stringify(quietHolder.why));
assert.ok(/may be stuck/.test(quietHolder.why || ''), 'in words that say what to do about it: ' + JSON.stringify(quietHolder.why));

assert.equal(retook.waiting.length, 1, 'one waiting line, as 13242 left it: ' + JSON.stringify(retook.lines));
assert.deepEqual(retook.refusals, [], 'and no refusal per attempt: ' + JSON.stringify(retook.refusals));

const free = out.free;
assert.ok(!free.error, 'the free-lock probe runs: ' + (free.error || ''));
assert.deepEqual(free.got, [false, ''], 'a 404 on the lock ref means nobody holds it: ' + JSON.stringify(free.got));
assert.deepEqual(free.lines, [], 'a free lock probed with a 404 is the answer, not a refusal line: ' + JSON.stringify(free.lines));

const unreadable = out.unreadable;
assert.ok(!unreadable.error, 'an unreadable lock is reported rather than thrown: ' + (unreadable.error || ''));
assert.equal(unreadable.got[0], null, 'an unknown lock stays unknown: ' + JSON.stringify(unreadable.got));
assert.equal(unreadable.lines.length, 1, 'a lock that cannot be read at all still says so, with its code: ' + JSON.stringify(unreadable.lines));
assert.ok(/403/.test(unreadable.lines[0] || ''), 'naming the code: ' + JSON.stringify(unreadable.lines));

const drop422 = out.drop422;
assert.ok(!drop422.error, 'a branch already gone does not stop the landing: ' + (drop422.error || ''));
assert.deepEqual(drop422.lines, [], 'a branch already gone is deleted quietly, as the success it is: ' + JSON.stringify(drop422.lines));

const drop403 = out.drop403;
assert.ok(!drop403.error, 'and a branch delete that is refused for another reason still does not stop the landing: ' + (drop403.error || ''));


const claim404 = out.claim404;
assert.ok(!claim404.error, 'the claim probe runs: ' + (claim404.error || ''));
assert.equal(claim404.got, true, 'a 404 on the claim ref is the claim being gone: ' + JSON.stringify(claim404.got));
assert.deepEqual(claim404.lines, [], 'and it is not printed as a refusal: ' + JSON.stringify(claim404.lines));

const claim403 = out.claim403;
assert.ok(!claim403.error, 'a claim that cannot be read is reported rather than thrown: ' + (claim403.error || ''));
assert.equal(claim403.got, false, 'an unreadable claim is not called gone: ' + JSON.stringify(claim403.got));
assert.equal(claim403.lines.length, 1, 'and it says so with its code: ' + JSON.stringify(claim403.lines));
assert.ok(/403/.test(claim403.lines[0] || ''), 'naming the code: ' + JSON.stringify(claim403.lines));

const branchGone = out.branch_gone;
assert.ok(!branchGone.error, 'the merged branch delete runs: ' + (branchGone.error || ''));
assert.ok(!branchGone.lines.some((l) => /was NOT deleted/.test(l)), 'a branch already gone is not reported as a failed delete: ' + JSON.stringify(branchGone.lines));
assert.ok(!branchGone.lines.some((l) => /was refused with http/.test(l)), 'and neither the delete nor the read-back prints a refusal: ' + JSON.stringify(branchGone.lines));
assert.ok(branchGone.lines.some((l) => /read the ref back to confirm it is gone/.test(l)), 'it confirms the branch is gone instead: ' + JSON.stringify(branchGone.lines));

console.log('PASS a refusal that means already in the state I wanted is a success: the wait says whether its holder was alive, a free lock is not an error, and a branch already gone is deleted quietly');
