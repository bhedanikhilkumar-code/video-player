// Round 13634 (w4): a 403 that is the API budget is named once, where it is first seen, with the reset as a clock time -
// instead of the NameError a rate-limited lane got from a caller's handler.
//
// main, 16:53: POST /git/refs refused 403, the handler read api()'s locals (`raw`, `heads`) and the lane got
// "NameError: name 'raw' is not defined" at scripts/land.py:3232. The fix is in api(), which every refusal passes through.
//
// This drives the real entry path: api() itself, against a stub that refuses. The assertion is on the sentence a caller can
// act on - the clock time and the minutes - not on an internal branch.
// The two cases that must ACCEPT: a 500 is never called a rate limit, and a 403 WITHOUT the rate-limit headers is an
// authorization refusal, not a budget.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ratelimit-'));
const reset = String(Math.floor(Date.now() / 1000) + 1800);
const probe = (mode) => `
import importlib.util, os, json, urllib.error
os.environ['VP_CALL_BUDGET'] = '900'
os.environ.pop('VP_LAND_API_STUB', None)
# The stub module bypasses the HTTP handler entirely, so the real urllib path is driven with a fake urlopen: that is the code
# a rate-limited lane actually runs.
import urllib.request
_h = {'x-ratelimit-remaining': '0', 'x-ratelimit-limit': '5000', 'x-ratelimit-reset': ${JSON.stringify(reset)}}
def _fake(req, timeout=None):
    mode = ${JSON.stringify(mode)}
    if mode == 'rate':
        raise urllib.error.HTTPError(req.full_url, 403, 'Forbidden', _h, None)
    if mode == 'auth':
        raise urllib.error.HTTPError(req.full_url, 403, 'Forbidden', {}, None)
    raise urllib.error.HTTPError(req.full_url, 500, 'Server Error', {}, None)
urllib.request.urlopen = _fake
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
kind = None
try:
    m.api('POST', '/repos/x/git/refs', {'ref': 'refs/locks/land'}, tok='t')
except urllib.error.HTTPError as e:
    kind = 'HTTPError %d' % e.code
except NameError as e:
    kind = 'NameError: %s' % e
print('PROBE' + json.dumps({'kind': kind}))
`;
const run = (mode) => {
  const r = spawnSync('python3', ['-c', probe(mode)], { cwd: root, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
  return { kind: line ? JSON.parse(line.slice(5)).kind : null, out };
};

// 1. The rate limit: the refusal is still a refusal, and the sentence names the budget and a clock time.
const rate = run('rate');
assert.ok(rate.kind, 'the rate probe printed no result: ' + rate.out.slice(0, 800));
assert.doesNotMatch(rate.kind, /NameError/, 'a rate-limited call crashed instead of refusing: ' + rate.kind);
assert.match(rate.out, /rate limit/i, 'the refusal does not name the rate limit: ' + rate.out.slice(-600));
assert.match(rate.out, /\d{1,2}:\d{2}/, 'the refusal gives no clock time for the reset: ' + rate.out.slice(-600));
assert.match(rate.out, /minutes from now|seconds from now/,
  'the refusal gives no distance a lane can act on: ' + rate.out.slice(-600));

// 2. Accept: a 403 with no rate-limit headers is an authorization refusal, not a budget.
const auth = run('auth');
assert.equal(auth.kind, 'HTTPError 403', 'an authorization refusal must surface as itself: ' + auth.kind);
assert.doesNotMatch(auth.out, /rate limit/i, 'an authorization refusal was called a rate limit: ' + auth.out.slice(-600));

// 3. Accept: a 500 is never called a rate limit.
const boom = run('boom');
assert.equal(boom.kind, 'HTTPError 500', 'a server error must surface as itself: ' + boom.kind);
assert.doesNotMatch(boom.out, /rate limit/i, 'a 500 was reported as a rate limit: ' + boom.out.slice(-600));

console.log('PASS a rate-limited refusal names the budget and its clock time, and neither a 403-without-headers nor a 500 is called one');
