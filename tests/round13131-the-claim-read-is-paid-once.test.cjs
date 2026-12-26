// Round 13131 (w4): a landing stops paying one commit read per claim ref, and the cache cannot hide a new claim.
//
// Measured before this round: one landing made 848 GitHub API calls, 813 of them one commit read per claim ref - 86 refs,
// five claims_now call sites. On a personal token's 5,000 calls an hour that is about five landings an hour, and the
// arithmetic for the day's target is unreachable until the claim read stops being paid on every call.
//
// The design is the immutable half only: the ref LIST is re-read every time (one call, and it is what changes), while a
// commit's message is cached by sha, because a sha names one message for ever. So the guard has to prove both halves -
// the saving, and that a claim created out of band is still seen - and it counts API calls through the stub's own log
// rather than trusting a printed line.
// GUARD-BUDGET: 25 s - four python children against the stub, no network, no landing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'r13131-'));
const cache = path.join(work, 'claim-messages.json');

const claimMessage = (n) => 'number ' + n + ' claimed 2026-12-21T05:00:00Z by w4 - a reason';
const claimsEnv = (claims) => JSON.stringify(claims);

function read(claims, label, opts) {
  const log = path.join(work, label + '.json');
  const script = [
    'import json, sys',
    "sys.path.insert(0, 'scripts')",
    'import land',
    'held = land.claims_now("tok")',
    "print(json.dumps({'held': {k: land.claim_lane(v) for k, v in held.items()}}))",
  ].join('\n');
  const out = cp.execFileSync('python3', ['-c', script], {
    cwd: ROOT, encoding: 'utf8',
    env: { ...process.env, VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_LOG: log, ...((opts && opts.noCache) ? {} : { VP_CLAIM_CACHE: cache }),
           VP_LAND_API_STUB_CLAIMS: claimsEnv(claims) },
  }).trim().split('\n').pop();
  const calls = JSON.parse(fs.readFileSync(log, 'utf8'));
  const commitReads = calls.filter((c) => c.method === 'GET' && /\/git\/commits\//.test(c.path)).length;
  const refLists = calls.filter((c) => /matching-refs/.test(c.path)).length;
  return { held: JSON.parse(out).held, commitReads, refLists, calls: calls.length, log };
}

const three = { 50001: claimMessage(50001), 50002: claimMessage(50002), 50003: claimMessage(50003) };

const first = read(three, 'first');
assert.equal(first.commitReads, 3, 'the first read pays one commit read per claim ref: ' + first.commitReads);
assert.equal(first.refLists, 1, 'and one call for the list of refs: ' + first.refLists);
assert.equal(first.held['50002'], 'w4', 'and the holder comes out of the message: ' + JSON.stringify(first.held));

const second = read(three, 'second');
assert.equal(second.commitReads, 0,
  'the second run pays NOTHING for the same refs - this is the saving the round exists for: ' + second.commitReads);
assert.equal(second.refLists, 1, 'and still re-reads the list, which is the half that changes: ' + second.refLists);
assert.deepEqual(second.held, first.held, 'and answers exactly what the first run answered: ' + JSON.stringify(second.held));

// The negative case: a claim created out of band, after the cache was written, must be seen.
const four = { ...three, 50004: claimMessage(50004) };
const third = read(four, 'third');
assert.equal(third.commitReads, 1, 'a claim that appeared out of band costs exactly one read: ' + third.commitReads);
assert.equal(third.held['50004'], 'w4', 'and it is SEEN, not hidden by the cache: ' + JSON.stringify(third.held));
assert.deepEqual(Object.keys(third.held).sort(), ['50001', '50002', '50003', '50004'], 'all four are held: ' + JSON.stringify(third.held));

// A claim that genuinely changes: same number, a new commit. The cache is keyed by sha, so the new sha is read.
const changed = { ...four, 50002: { message: 'number 50002 claimed 2026-12-21T06:00:00Z by w9 - taken over', sha: '7'.repeat(40) } };
const fourth = read(changed, 'fourth');
assert.equal(fourth.commitReads, 1, 'a re-claimed number costs exactly one read: ' + fourth.commitReads);
assert.equal(fourth.held['50002'], 'w9', 'and the NEW holder is what comes back, not the cached one: ' + JSON.stringify(fourth.held));

// The cache file is the thing that made the saving, so it has to exist and carry a message per sha.
const stored = JSON.parse(fs.readFileSync(cache, 'utf8'));
assert.ok(Object.keys(stored).length >= 4, 'the cache carries a message per sha: ' + Object.keys(stored).length);
assert.ok(Object.values(stored).every((v) => v && v.message), 'and never an empty one, because an unreadable claim is UNKNOWN and caching it would name nobody: ' + JSON.stringify(stored).slice(0, 200));

// The regression this round caused and then fixed, kept as a case so it cannot come back: round11144 mocks land.api
// to stage its claims, and with no explicit cache path the cache must not serve or store anything for a replaced api.
const mockedOne = read(three, 'mocked-one', { noCache: true });
const mockedTwo = read(three, 'mocked-two', { noCache: true });
assert.equal(mockedTwo.commitReads, 3,
  'a replaced or stubbed api is never cached, so the second run pays again: ' + mockedTwo.commitReads);
assert.equal(mockedOne.commitReads, 3, 'and the first run pays as it always did: ' + mockedOne.commitReads);

// And it is WIRED: claims_now is the only reader of the claim refs, and the cache is what it consults.
const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
assert.match(src, /info = claim_message\(r\['object'\]\['sha'\]\)/,
  'claims_now asks the cache for the sha before it asks GitHub');
assert.match(src, /claim_message_remember\(r\['object'\]\['sha'\], info\)/,
  'and remembers what it really read');

fs.rmSync(work, { recursive: true, force: true });
console.log('round13131: the claim read is paid once per sha, and a claim created out of band is still seen');
