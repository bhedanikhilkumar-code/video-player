// Round 12696 (w4): a lane can re-claim a number it already holds, and another lane still cannot.
//
// The claim ref records the sandbox that created it, and a sandbox does not survive a restart. same_claimant compared those
// ids, so a lane that had claimed a number and then lost its sandbox was told its own claim belonged to "a lane that did not
// name itself" - and the second half of a split landing could never re-claim the number it was holding. Every lane worked
// around it by reading the ref by hand, which is why it cost nine calls rather than a round.
//
// The lane is the identity. This guard drives the documented path - land.py --claim - against a staged claim that carries a
// different sandbox id, and proves both halves: the lane gets its number back, and a different lane is still refused.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reclaim-'));
const log = path.join(tmp, 'calls.json');
const NUMBER = '12667';
const staged = {};
staged[NUMBER] = 'number ' + NUMBER + ' claimed 2026-12-19T00:20:00Z by w4 - the round the lane already holds [id sandbox-old]';

const claim = (lane) => spawnSync('python3', [LAND, '--claim', NUMBER, '--lane', lane, '--why', 'a re-claim probe'],
  { cwd: ROOT, encoding: 'utf8', timeout: 100000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1',
    VP_LAND_REEXEC: '1', VP_LANE_ID: 'sandbox-new', VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_LOG: log,
    VP_LAND_API_STUB_MAIN: 'a'.repeat(40), VP_LAND_API_STUB_CLAIMS: JSON.stringify(staged) } });

// 1. the lane's own claim, made in a sandbox that no longer exists, is its own claim
const own = claim('w4');
const ownOut = String(own.stdout || '') + String(own.stderr || '');
assert.equal(own.status, 0, 'a lane should be able to re-claim a number it already holds: ' + ownOut.slice(-600));
assert.match(ownOut, /already holds the claim on 12667/, 'and it should say the claim is already held: ' + ownOut.slice(-600));
assert.doesNotMatch(ownOut, /not yours to take/,
  'the lane must not be refused its own number for having lost a sandbox: ' + ownOut.slice(-600));

// 2. a different lane is still refused, which is the case the check exists for
const other = claim('w13');
const otherOut = String(other.stdout || '') + String(other.stderr || '');
assert.notEqual(other.status, 0, 'another lane should still be refused: ' + otherOut.slice(-600));
assert.match(otherOut, /already claimed by w4/, 'and the refusal should name the lane that holds it: ' + otherOut.slice(-600));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12696: a lane re-claims a number it holds even from another sandbox, and another lane is still refused');
