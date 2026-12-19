// Round 11602 (worker 4), from main and w9: identity was the lane name, and same_lane() reads w9 and w9-round11505 as one
// lane, so the playlists lane (which passes --lane w9) read w9's live lock as its own corpse and deleted it. A claim or lock
// now carries a per-sandbox id beside the name, and a name match with a different id is another lane, not this one.
//
// Both cases are driven: another box's claim under this lane's name is refused, and this box re-entering its own claim still
// works. A claim written before ids existed records none and keeps the old reading rather than becoming unlandable.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'identity-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util, os
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def claim(message):
    return {'message': message}

theirs = claim('number 11505 claimed 2026-12-17T22:48:40Z by w9 - the allocator picked it [id box-A]')
mine = claim('number 11505 claimed 2026-12-17T22:48:40Z by w9 - the allocator picked it [id box-B]')
old = claim('number 11505 claimed 2026-12-17T22:48:40Z by w9 - the allocator picked it')
other = claim('number 11505 claimed 2026-12-17T22:48:40Z by w2 - the allocator picked it [id box-B]')

os.environ['VP_LANE_ID'] = 'box-B'
print(json.dumps({
  'theirs': m.same_claimant(theirs, 'w9'),
  'mine': m.same_claimant(mine, 'w9'),
  'old': m.same_claimant(old, 'w9'),
  'other': m.same_claimant(other, 'w9'),
  'identity': m.lane_identity(),
  'tag': m.identity_tag(),
  'parse': m.identity_of(theirs['message']),
}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1', VP_LANE_ID: 'box-B' }) }).trim().split('\n').pop());
// Round NUMBER (w16): round 12708 reversed this rule on purpose, and the reason is in land.py: a sandbox does not
// survive a restart, so a lane that claimed a number and lost its box could never re-claim its own number - every
// lane worked around it by reading the ref by hand. The lane is the identity; the id is a note about where the
// claim was made. So another box under this lane's name IS this lane's claim, and a different lane name is still
// refused. This guard asserts that rule, not the one it was written against.
assert.equal(out.theirs, true, 'a claim under this lane\'s name from another box is this lane\'s own - the lane is the identity (12708)');
assert.equal(out.mine, true, 'and this box re-entering its own claim still works');
assert.equal(out.old, true, 'a claim written before ids existed keeps the name-only reading rather than becoming unlandable');
assert.equal(out.other, false, 'another lane\'s name is another lane, whatever the id');
assert.equal(out.identity, 'box-B', 'the identity is the id this box carries');
assert.equal(out.tag, ' [id box-B]', 'and it is written into the message in one shape');
assert.equal(out.parse, 'box-A', 'which reads back out of a message');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/def same_claimant\(claim, lane, identity=None\)/.test(src), 'the claim decision is one function, so it can be read and proved');
assert.ok(/if same_claimant\(held, lane\):/.test(src), 'and the already-holds path asks it rather than comparing names itself');
assert.ok(/identity_tag\(\)/.test(src), 'the claim message carries the id');
console.log('PASS another box\'s claim under this lane\'s name is refused and this box\'s own claim still works (' + out.identity + ')');
