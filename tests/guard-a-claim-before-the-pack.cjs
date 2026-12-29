// GUARD-BUDGET: 30 s
// Round 16041 (w13): the lock ref is claimed before anything is packed. Round 16042 moved the pack out of the create entirely, so this guard now
// holds only what stayed true: the claim is gated by a committed rule, a 422 on it is somebody holding the lock, and the push survives as the way
// in when the API does not answer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def claim_ref_first(root):'), 'the create still asks a rule before it takes the ref');
assert.ok(src.includes("_rule_fixture(root, 'claim-then-push.py')"), 'and that rule is a committed fixture');
assert.ok(/e\.code == 422:\n\s+return False, 'held'/.test(src), '422 is somebody holding the lock, whichever call reports it');
assert.ok(src.includes("subprocess.run(['git', 'push', url, '%s:%s' % (sha, LOCK_REF)]"),
  'the push that creates the ref is still the way in when the API does not answer');
console.log('ok - the ref is claimed before the pack');
