// Round 13653 (w4): the budget pre-check reads the budget that is enforced, not the free endpoint that always has room.
//
// Measured at 17:53:58, same token, same moment: /rate_limit said 3926 remaining, reset 18:18:09, while a real call was refused
// with remaining 0, used 5000, reset 17:58:57. Two windows twenty minutes apart. budget_check read /rate_limit, so it could
// almost never fire - the pre-check existed and did nothing, which is how lanes kept dying mid-run on a 403 they could have been
// told about before claiming.
//
// This proves the two halves main asked for:
// - it REFUSES when the enforced headers say 0, and the sentence carries that clock time;
// - it does NOT refuse when there is room, so the fix cannot trade a silent no-op for a fleet-wide stop.
// Both drive budget_check, the pre-check itself. budget_probe is driven with an injected fetch so the header reading is proved
// for a 403 and a 200 without spending a call, and the case that must ACCEPT - a response with no rate-limit headers - returns
// None rather than inventing a spent budget.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import importlib.util, os, json, io, contextlib, time, email.message
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def heads(**kw):
    h = email.message.Message()
    for k, v in kw.items():
        h[k.replace('_', '-')] = str(v)
    return h

now = int(time.time())
reset_far = now + 900          # 15 minutes out: a landing cannot wait it out, so a spent budget refuses
reset_soon = now + 5           # inside RATE_LIMIT_MAX_WAIT: api() would wait, so no refusal

out = {}

# 1. budget_probe reads the ENFORCED headers off a 403 (the case that actually happens when the budget is gone).
fetched = {}
def fetch_403(u, h, timeout):
    fetched['url'] = u
    return 403, heads(x_ratelimit_remaining=0, x_ratelimit_reset=reset_far, x_ratelimit_limit=5000)
out['probe_403'] = m.budget_probe('tok', fetch=fetch_403)
out['probe_url'] = fetched.get('url')

# 2. and off a 200 with room.
def fetch_200(u, h, timeout):
    return 200, heads(x_ratelimit_remaining=4900, x_ratelimit_reset=reset_far, x_ratelimit_limit=5000)
out['probe_200'] = m.budget_probe('tok', fetch=fetch_200)

# 3. the accept case: no rate-limit headers is not a spent budget.
def fetch_bare(u, h, timeout):
    return 200, heads()
out['probe_bare'] = m.budget_probe('tok', fetch=fetch_bare)

# 4. budget_check REFUSES on a spent budget, and says the clock time the headers carried.
m.budget_probe = lambda tok, **kw: (0, reset_far, '5000')
buf, err = io.StringIO(), io.StringIO()
code = None
try:
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
        m.budget_check('tok')
except SystemExit as e:
    code = e.code
out['refuse'] = {'code': code, 'said': buf.getvalue() + err.getvalue(),
                 'clock': time.strftime('%H:%M', time.localtime(reset_far))}

# 5. and does NOT refuse when there is room.
m.budget_probe = lambda tok, **kw: (4900, reset_far, '5000')
buf2, err2 = io.StringIO(), io.StringIO()
try:
    with contextlib.redirect_stdout(buf2), contextlib.redirect_stderr(err2):
        out['room'] = m.budget_check('tok')
except SystemExit as e:
    out['room'] = 'SystemExit %s' % e.code
out['room_said'] = buf2.getvalue() + err2.getvalue()

# 6. and does NOT refuse when the budget is spent but the reset is close enough for api() to wait it out.
m.budget_probe = lambda tok, **kw: (0, reset_soon, '5000')
try:
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        out['soon'] = m.budget_check('tok')
except SystemExit as e:
    out['soon'] = 'SystemExit %s' % e.code

print('PROBE' + json.dumps(out))
`;

const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
const out = JSON.parse(line.slice(5));

// The probe reads the enforced headers, from a real repository endpoint, for a refusal and for a 200.
assert.deepEqual(out.probe_403, [0, out.probe_403[1], '5000'], 'the probe did not read the 403 headers: ' + JSON.stringify(out.probe_403));
assert.match(out.probe_url || '', /^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+$/,
  'the probe did not ask a real repository endpoint: ' + out.probe_url);
assert.equal(out.probe_200[0], 4900, 'the probe did not read the 200 headers: ' + JSON.stringify(out.probe_200));
assert.equal(out.probe_bare, null, 'a response with no rate-limit headers invented a budget: ' + JSON.stringify(out.probe_bare));

// It REFUSES when the enforced headers say 0, and the sentence carries the clock time from those headers.
assert.equal(out.refuse.code, 3, 'a spent budget did not refuse with exit 3: ' + JSON.stringify(out.refuse));
assert.match(out.refuse.said, /budget is spent/i, 'the refusal does not say the budget is spent: ' + out.refuse.said.slice(0, 500));
assert.ok(out.refuse.said.includes(out.refuse.clock),
  'the refusal does not carry the reset clock time ' + out.refuse.clock + ': ' + out.refuse.said.slice(0, 500));

// It does NOT refuse when there is room: the fix must not become a fleet-wide stop.
assert.equal(out.room, null, 'a budget with 4900 left refused the landing: ' + JSON.stringify(out.room) + ' ' + out.room_said.slice(0, 400));
assert.equal(out.room_said.trim(), '', 'a landing with room printed a refusal: ' + out.room_said.slice(0, 400));

// And a spent budget whose reset is inside the wait api() allows is not a refusal either.
assert.equal(out.soon, null, 'a reset api() could wait out refused the landing: ' + JSON.stringify(out.soon));

console.log('PASS the pre-check refuses on the enforced headers, quotes their clock time, and never refuses when there is room');
