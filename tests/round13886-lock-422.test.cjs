#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 13886 (w4), tooling: a 422 on the break means the lock is already gone, and the waiter carries on.
//
// Round 13823 paid 645 s over its floor on one corpse lock: the break's DELETE came back 422 "Reference does not exist" - the ref had
// already gone, because two waiters decide the same holder is dead and the first delete takes it - and the code reported "not broken"
// and went back to polling a lock that was free. This drives break_if_abandoned itself with the api faked, so the answer comes from the
// function's return value, not from a sentence: absent means broken, still there means another lane took it.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import importlib.util, io, json, os, sys, urllib.error, contextlib
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

OLD = '2026-12-24T06:00:00Z'   # hours before now, so the beat is stale whatever the threshold is
SHA = 'a' * 40

def drive(delete_status, ref_left):
    """Run break_if_abandoned with the api faked. delete_status is what the DELETE answers, ref_left what the ref looks like after."""
    state = {'present': True}
    def api(method, p, tok=None, quiet=False, **kw):
        if method == 'GET' and '/git/ref/' in p:
            return {'object': {'sha': SHA}}
        if method == 'GET' and '/git/commits/' in p:
            return {'message': 'landing lock held by w19/round-13878 at ' + OLD, 'committer': {'date': OLD}}
        if method == 'DELETE':
            # the ref answers every case: what the world looks like after this call is ref_left, whatever status came back
            state['present'] = ref_left
            if delete_status != 200:
                raise urllib.error.HTTPError('https://api.github.com' + p, delete_status, 'Reference does not exist', None, None)
            return {}
        raise AssertionError('unexpected api call: ' + method + ' ' + p)
    land.api = api
    land.lock_ref_present = lambda root: state['present']
    land.branch_ref_present = lambda root, holder: False
    land.round_on_main = lambda number, root: False
    land.claim_is_gone = lambda number, tok: True
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        broke = land.break_if_abandoned('/tmp', 'tok')
    return {'broke': broke, 'said': buf.getvalue()}

print(json.dumps({
    'gone': drive(422, False),        # the ref was already gone: this IS the break
    'taken': drive(422, True),        # another lane took it in that instant: not free, keep waiting
    'deleted': drive(200, False),     # the ordinary break still works
    'refused': drive(500, False),     # any other error is still a refusal
}))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the break could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-4).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a 422 whose ref is gone is the break, not a refusal to break it', () => {
  assert.equal(r.gone.broke, true, 'the break reported not-broken for a lock that is already gone: ' + r.gone.said.trim());
  assert.match(r.gone.said, /already gone/, 'the log does not say the 422 was read as the lock being gone: ' + r.gone.said.trim());
});

check('a 422 whose ref another lane has taken keeps waiting', () => {
  assert.equal(r.taken.broke, false, 'the break carried on over a lock another lane had just taken');
  assert.match(r.taken.said, /another lane has taken it/, 'the log does not say why it waited: ' + r.taken.said.trim());
});

check('the ordinary break still answers from the ref', () => {
  assert.equal(r.deleted.broke, true, 'a successful delete with the ref gone did not count as the break');
});

check('any other status is still a refusal', () => {
  assert.equal(r.refused.broke, false, 'a 500 on the delete was read as a break');
});
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
