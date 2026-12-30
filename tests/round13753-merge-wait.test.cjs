// Round 13753 (w4): a landing waits for the check that is holding its merge, instead of handing the round back.
//
// From main, on the chain that cost three landings tonight: a Pages preview starts on every push, so a merge within a minute of
// pushing is refused once with mergeable_state 'unstable', and the landing stopped there with the resume line. That hand-back is
// the head of the chain - resume, conflict, re-apply, stale sample. This drives settle_checks_before_merge() against a stub whose
// checks settle, never settle, or cannot be read, and asserts the wiring in the commit path is between the push and the merge.
// On the base there is no such function at all, which is why the hand-back happened.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import importlib.util, io, json, sys, time
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class Tee(object):
    def __init__(self, real):
        self.real = real
        self.buf = io.StringIO()
    def write(self, s):
        self.buf.write(s)
        self.real.write(s)
        return len(s)
    def flush(self):
        self.real.flush()
tee = Tee(sys.stdout)
sys.stdout = tee
r = {'has': hasattr(m, 'settle_checks_before_merge')}
if r['has']:
    CALLS = []
    def run_case(sequence, wait, poll):
        state = {'n': 0}
        CALLS[:] = []
        def fake_api(method, path, body=None, tok=None, quiet=False):
            CALLS.append(method + ' ' + path)
            if 'check-runs' in path:
                i = min(state['n'], len(sequence) - 1)
                state['n'] += 1
                kind = sequence[i]
                if kind == 'error':
                    import urllib.error
                    raise urllib.error.HTTPError(path, 500, 'boom', {}, None)
                if kind == 'done':
                    return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'completed'}]}
                return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'in_progress'}]}
            return {}
        m.api = fake_api
        m.api.__module__ = m.__name__
        m.api.__name__ = 'api'
        before = len(tee.buf.getvalue())
        started = time.time()
        waited = m.settle_checks_before_merge('f' * 40, 'tok', wait=wait, poll=poll)
        return {'waited': round(waited, 2), 'elapsed': round(time.time() - started, 2),
                'calls': list(CALLS), 'said': tee.buf.getvalue()[before:]}
    r['none'] = run_case(['done'], 2, 0.2)
    r['settles'] = run_case(['busy', 'busy', 'done'], 5, 0.2)
    r['never'] = run_case(['busy'], 0.8, 0.2)
    r['error'] = run_case(['error'], 2, 0.2)
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 30000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

// A. Nothing running: no wait, one read, and the merge goes straight ahead. This is the case every landing meets.
assert.equal(r.has, true, 'the landing has no way to wait for the check holding its merge, so it hands the round back');
assert.ok(r.none.waited < 0.2, 'a landing with no check running still waited: ' + JSON.stringify(r.none));
assert.equal(r.none.calls.length, 1, 'a landing with no check running read check-runs more than once: ' + JSON.stringify(r.none.calls));

// B. A check that settles: it waits for it and says so, rather than stopping.
assert.ok(r.settles.waited >= 0.4, 'the wait did not wait for a check that settles: ' + JSON.stringify(r.settles));
assert.ok(r.settles.calls.length >= 3, 'the wait did not poll the check: ' + JSON.stringify(r.settles.calls));
assert.match(r.settles.said || '', /settled after/, 'the landing does not say the check settled: ' + (r.settles.said || ''));

// C. A check that never settles: bounded, no exception, and the resume line still applies.
assert.ok(r.never.waited <= 1.6, 'an unsettled check held the landing past its bound: ' + JSON.stringify(r.never));
assert.match(r.never.said || '', /still running after/, 'the landing does not say the check is still running: ' + (r.never.said || ''));

// D. A check-runs read that fails: no wait, no exception, the merge goes ahead as it did before.
assert.equal(r.error.waited, 0, 'a failed check-runs read turned into a wait: ' + JSON.stringify(r.error));

// E. The wiring: the wait is called between the push and the merge in the commit path, not merely defined.
const src = fs.readFileSync(land, 'utf8');
const push = src.indexOf('sha, pr, title, stack_shas = push_and_merge(');
// Round 14957 (w29): the wait is decided and taken by wait_for_merge_check now, and the merge is asked for through
// merge_with_ledger_refresh. The wiring this guard is named for is unchanged - the push, then the wait, then the merge.
const wait = src.indexOf('wait_for_merge_check(sha, tok,', push);   // the call, not the definition above it
const merge = src.indexOf('merge = merge_with_ledger_refresh(');
assert.ok(push > 0 && wait > push && merge > wait,
  'the wait is not wired between the push and the merge: push=' + push + ' wait=' + wait + ' merge=' + merge);

console.log('PASS a landing with no check running does not wait, a check that settles is waited for and named, an unsettled '
  + 'check is bounded, a failed read does not become a wait, and the wait is wired between the push and the merge');
