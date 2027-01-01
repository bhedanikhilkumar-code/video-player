#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14120 (w4), tooling: a landing that reaches the lock with no budget left refuses, it does not raise.
//
// Round 14103 put the wait's clock at the top of the loop, and the sentence it stops with names the holder - which the refusal
// path binds only after it has read the lock. On a call that arrives with nothing left to wait, the clock fires on the first
// turn, before any read, and the sentence raised UnboundLocalError instead of refusing. round11618's guard found it on the tip
// 14103 landed on: "the different-unit path runs clean: UnboundLocalError: local variable 'holder' referenced before assignment".
//
// This drives acquire_lock with a budget of zero, which is the state every landing reaches when the gate has eaten the call.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, sys, urllib.error

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

# Nothing left to wait with: lock_wait_budget is what a landing computes from CALL_BUDGET minus what it has spent.
land.lock_wait_budget = lambda elapsed, wait=None, budget=None, reserve=None: 0
land.LOCK_POLL = 0.01
land.LOCK_POLL_PAUSE = 0.01

def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if method == 'GET' and '/commits/' in path:
        return {'commit': {'tree': {'sha': 'b' * 40}}, 'message': 'land lock x by w9 unit all pid 1 run abc',
                'committer': {'date': '2026-12-25T01:00:00Z'}}
    if method == 'POST' and path.endswith('/git/commits'):
        return {'sha': 'c' * 40}
    if method == 'POST' and path.endswith('/git/refs'):
        raise urllib.error.HTTPError('http://x', 422, 'Reference already exists', {}, None)
    if method == 'GET' and '/git/ref/' in path:
        return {'object': {'sha': 'holder-1'}}
    if method == 'DELETE':
        return {}
    raise AssertionError('unexpected api call: ' + method + ' ' + path)

land.api = fake_api
land.lock_ref_via_git = lambda root: ('held', 'holder-1')
land.start_heartbeat = lambda *a, **k: None
land.install_term_release = lambda *a, **k: None

out = {'stopped': None, 'returned': None}
try:
    out['returned'] = land.acquire_lock('tok', 'w4', root='.')
except SystemExit as e:
    out['stopped'] = e.code
except BaseException as e:
    out['stopped'] = 'raised ' + type(e).__name__ + ': ' + str(e)[:200]
print(json.dumps(out))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 60000 });
let out;
try { out = JSON.parse((r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
assert.equal(out.stopped, 5, 'a call with no budget left did not refuse with 5, it came back as ' + JSON.stringify(out.stopped));
assert.equal(out.returned, null, 'a call with no budget left took the lock anyway');

console.log('PASS a landing that reaches the lock with no budget left refuses instead of raising');
