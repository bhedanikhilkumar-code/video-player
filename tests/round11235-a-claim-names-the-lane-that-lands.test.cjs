// Round 11235 (worker 4, from w10's and w16's collisions within an hour of the allocator going live). --number claimed the
// number it printed, which was the right shape - but it recorded the claim under no lane, so the landing that followed
// could not match it and refused its own number. w10 had to break its own claim and re-claim with --lane, which is a step
// more than the one the allocator removed; w16 found that without --lane the claim reads as held by the literal name
// "--number". Two fixes, and both are about the same thing: the claim has to name the lane the landing will use.
//
//   1. --number, --claim and --break-claim refuse without a lane identity, with a message that says to pass --lane wN.
//   2. The lane a claim names is parsed to the end of the name rather than its first word, and two names that share the
//      worker prefix (w4 and w4/11219-allocator-lane) are the same lane, because the desk derives one or the other
//      depending on which flag the caller used.
//
// Driven against a stand-in API, the way round11144 and round11214 drive the desk: no real ref is touched.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, contextlib, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'lane-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    // The desk prints its own lines to stdout (a skipped number, a warning), so the answer is the last line that is JSON
    // rather than simply the last line.
    // VP_LAND_REEXEC=1 is what STOPS the desk re-executing into origin/main's copy - the name reads backwards, and it is
    // the reason a case here can reach the desk's own main() at all while scripts/land.py has uncommitted changes.
    const lines = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    const answer = lines.filter((l) => l.trim().startsWith('{')).pop();
    return JSON.parse(answer);
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

// 1. The lane a claim names is the whole name, not its first word - and the placeholder the desk used to write is read
//    back as what it says, which is what let a claim name nobody.
const parsed = py(`
out = {}
out['whole'] = m.claim_lane({'message': 'number 11219 claimed 2026-12-17T10:00:00Z by w16 - the picker round'})
out['placeholder'] = m.claim_lane({'message': 'number 11219 claimed 2026-12-17T10:00:00Z by an unnamed lane - no purpose given'})
out['none'] = m.claim_lane({'message': 'no lane in this message'})
print(json.dumps(out))
`);
assert.equal(parsed.whole, 'w16', 'a claim names its lane in full: ' + JSON.stringify(parsed));
assert.equal(parsed.placeholder, 'an unnamed lane',
  'and a placeholder comes back as the placeholder, not as its first word: ' + JSON.stringify(parsed));
assert.equal(parsed.none, '', 'and a message that names no lane reads as none: ' + JSON.stringify(parsed));

// 2. The same worker is the same lane whether the name carries a branch suffix or not.
const same = py(`
out = {}
out['prefix'] = m.same_lane('w4', 'w4/11219-allocator-lane')
out['exact'] = m.same_lane('w4', 'w4')
out['different'] = m.same_lane('w4', 'w16')
out['placeholder'] = m.same_lane('an unnamed lane', 'w4')
out['empty'] = m.same_lane('', 'w4')
print(json.dumps(out))
`);
assert.equal(same.prefix, true, 'a claim on w4 matches a landing on w4/some-branch: ' + JSON.stringify(same));
assert.equal(same.exact, true, 'and the same name matches itself: ' + JSON.stringify(same));
assert.equal(same.different, false, 'a different worker is a different lane: ' + JSON.stringify(same));
assert.equal(same.placeholder, false, 'and a claim that named nobody matches no landing: ' + JSON.stringify(same));
assert.equal(same.empty, false, 'and an empty lane matches nothing: ' + JSON.stringify(same));

// 3. A landing on a claim taken under its own worker prefix is not refused its own number. This is the case that cost
//    w10 a break-and-re-claim.
const own = py(`
def fake_api(method, p, body=None, tok=None):
    if '/matching-refs/' in p:
        return [{'ref': 'refs/claims/11219', 'object': {'sha': 'aa11219'}}]
    if '/git/commits/' in p:
        return {'message': 'number 11219 claimed 2026-12-17T10:00:00Z by w4 - the allocator lane',
                'committer': {'date': '2026-12-17T10:00:00Z'}}
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
m.ledger_numbers_at = lambda root, ref='origin/main': set()
m.ledger_row = lambda root, number: ('11219', 'w4', '2026-12-17', 'the allocator lane')
out = {}
try:
    with contextlib.redirect_stdout(io.StringIO()) as buf:
        m.claim_check('.', 'tok', '11219', 'w4/11219-allocator-lane')
    out['refused'] = False
    out['said'] = buf.getvalue()
except SystemExit as e:
    out['refused'] = True
    out['code'] = e.code
print(json.dumps(out))
`);
assert.equal(own.refused, false,
  'a landing whose branch carries the claim\'s worker is not refused its own number: ' + JSON.stringify(own));

// 4. The other half: --number with no lane refuses, and says what to pass. Driven through the desk's own argument parsing,
//    so this is the invocation a lane actually types rather than a function called directly.
const noLane = py(`
sys.argv = ['land.py', '--number']
m.token = lambda: 'tok'
out = {}
buf = io.StringIO(); err = io.StringIO()
try:
    with contextlib.redirect_stderr(err):
        with contextlib.redirect_stdout(buf):
            m.main()
    out['stopped'] = False
except SystemExit as e:
    out['stopped'] = True
    out['code'] = e.code
out['said'] = err.getvalue() + buf.getvalue()
print(json.dumps(out))
`);
assert.equal(noLane.stopped, true,
  '--number with no lane stops instead of claiming under a name nobody can match: ' + JSON.stringify(noLane));
assert.equal(noLane.code, 2, 'and it stops as a refusal rather than a crash: ' + JSON.stringify(noLane));
assert.match(noLane.said, /--lane wN/, 'and the message says which flag to pass: ' + noLane.said);


// 5. w16's exact breakage: the claim written by --number named the holder "--number", so neither the landing nor --claim
//    could match it. Driven through the desk's own parsing with a stand-in API that records the message it creates, because
//    the holder is a string inside a commit the desk makes - not something a function argument can be read for.
const holder = py(`
created = []
def fake_api(method, p, body=None, tok=None):
    if method == 'GET' and '/matching-refs/' in p:
        return []
    if method == 'GET' and p.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'main-sha'}}
    if method == 'GET' and p.endswith('/commits/main-sha'):
        return {'commit': {'tree': {'sha': 'tree-sha'}}}
    if method == 'POST' and p.endswith('/git/commits'):
        created.append(body['message'])
        return {'sha': 'claim-sha'}
    if method == 'POST' and p.endswith('/git/refs'):
        return {}
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
m.token = lambda: 'tok'
m.highest_round = lambda root, git=None: 11226
m.ledger_numbers_at = lambda root, ref='origin/main': set()
class R:
    returncode = 0
    stdout = ''
    stderr = ''
class S:
    @staticmethod
    def run(*a, **k):
        return R()
m.subprocess = S
sys.argv = ['land.py', '--number', '--lane', 'w16', '--why', 'the picker round']
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.main()
holder = m.claim_lane({'message': created[0]}) if created else ''
print(json.dumps({'created': created, 'holder': holder, 'said': buf.getvalue()}))
`);
assert.equal(holder.created.length, 1, 'the number was claimed in the same call that printed it: ' + JSON.stringify(holder));
assert.match(holder.created[0], / by w16 - /,
  'and the claim names the lane that was passed: ' + JSON.stringify(holder.created[0]));
// The reason may mention the flag - it is prose - but the holder must not: the holder is the field claim_lane reads and
// the landing compares, and "--number" in that field is exactly what made w16's claim unmatchable.
assert.equal(holder.holder, 'w16',
  'and the holder field is the lane, not the flag that broke w16: ' + JSON.stringify(holder));

// 6. w16's second report: --from-gate was told to be called alone, then demanded the branch and the base. Both are read
//    from the report now, and the proof is that a call with nothing but --from-gate gets as far as the tree-hash check -
//    the first thing that needs the base it was given - instead of stopping for a missing argument.
const fromGate = py(`
import tempfile, subprocess as sp
head = sp.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
report = tempfile.mkstemp(suffix='.json')[1]
open(report, 'w').write(json.dumps({'base': head, 'branch': 'w4/11235-a-claim-names-the-lane-that-lands',
                                   'tree_hash': 'deadbeef' * 8, 'gate': 'PASS', 'files': ['scripts/land.py'],
                                   'delete': [], 'patch': [], 'test': [], 'message_file': None,
                                   'title_file': None, 'body_file': None, 'smoke_ok': True, 'smoke_line': 'SMOKE-OK'}))
m.token = lambda: 'tok'
# Round 12752 (w16): this probe drives the real --from-gate entry, which now refuses any landing that has not said how
# its edit is re-applied. The probe re-applies nothing - it is reading the line the desk prints before it touches the
# tree - so it says so with --no-prep instead of being turned away before the line it asserts on.
sys.argv = ['land.py', '--from-gate', report, '--no-prep']
buf = io.StringIO(); err = io.StringIO()
out = {}
try:
    with contextlib.redirect_stderr(err):
        with contextlib.redirect_stdout(buf):
            m.main()
    out['stopped'] = False
except SystemExit as e:
    out['stopped'] = True
    out['code'] = e.code
out['said'] = buf.getvalue() + err.getvalue()
print(json.dumps(out))
`);
assert.equal(fromGate.stopped, true, 'the call stops at the tree it does not match: ' + JSON.stringify(fromGate));
// The line the desk prints before it touches the tree names the branch and the base it will use, and both came out of the
// report - so this asserts the fact rather than how far the call happened to get on the day it ran.
assert.match(fromGate.said, /land: starting branch w4\/11235-a-claim-names-the-lane-that-lands from [0-9a-f]{8}/,
  'and the branch and the base it used came from the report rather than being demanded: ' + fromGate.said);


// 7. The sequence every lane uses now, driven end to end inside one process: --number picks and claims, and then a landing
//    on that number - with no --claim in between - must not be refused its own claim. w10 found the reason the first shape
//    of this failed: the claim message read "picked by --number", and the lane was taken from the LAST " by " in it. Both
//    halves are asserted here - the message carries one " by ", and the holder it produces is the lane that picked.
const sequence = py(`
claims = {}
created = []
def fake_api(method, p, body=None, tok=None):
    if method == 'GET' and '/matching-refs/' in p:
        return [{'ref': 'refs/claims/%s' % n, 'object': {'sha': 'aa' + n}} for n in sorted(claims)]
    if method == 'GET' and '/git/commits/' in p:
        n = p.rsplit('/', 1)[-1][2:]
        return {'message': claims.get(n, ''), 'committer': {'date': '2026-12-17T12:00:00Z'}}
    if method == 'GET' and p.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'main-sha'}}
    if method == 'GET' and p.endswith('/commits/main-sha'):
        return {'commit': {'tree': {'sha': 'tree-sha'}}}
    if method == 'POST' and p.endswith('/git/commits'):
        created.append(body['message'])
        return {'sha': 'claim-sha'}
    if method == 'POST' and p.endswith('/git/refs'):
        n = body['ref'].rsplit('/', 1)[-1]
        claims[n] = created[-1]
        return {}
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
m.token = lambda: 'tok'
m.highest_round = lambda root, git=None: 11226
m.ledger_numbers_at = lambda root, ref='origin/main': set()
m.ledger_row = lambda root, number: None
class R:
    returncode = 0
    stdout = ''
    stderr = ''
class S:
    @staticmethod
    def run(*a, **k):
        return R()
m.subprocess = S
sys.argv = ['land.py', '--number', '--lane', 'w16', '--why', 'the picker round']
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.main()
picked = buf.getvalue().split(chr(10))[0]
out = {'picked': picked, 'message': claims.get(picked, '')}
refused = None
try:
    with contextlib.redirect_stdout(io.StringIO()):
        m.claim_check('.', 'tok', picked, 'w16/the-branch-the-landing-uses')
    refused = False
except SystemExit:
    refused = True
out['refused'] = refused
out['bys'] = out['message'].count(' by ')
print(json.dumps(out))
`);
assert.equal(sequence.refused, false,
  'a landing on the number --number just picked is not refused its own claim: ' + JSON.stringify(sequence));
assert.equal(sequence.bys, 1,
  'and the claim message carries exactly one " by ", so no parser can read the reason as the holder: ' +
  JSON.stringify(sequence.message));

console.log('round11235: a claim names the lane the landing will use, and the landing matches its own claim');
