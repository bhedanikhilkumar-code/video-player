// GUARD-BUDGET: 30 s
// Round 14903 (w13), from main and tonight's 118.7.0 on three merges (14893, 14891, 14897): the number a round's round-number
// maps to is reserved before it is written.
//
// The number was read from the round-number and written by put_version_in_tree with no ref ever created for it, so two rounds
// that derived the same one both wrote it and nothing on main could tell them apart afterwards.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

calls = []
land.version_for_number = lambda root, number: 'v118.8'
def reserve(root, base, version):
    calls.append(version)
    return 'v118.9'
land.reserve_accepted_version = reserve
got = land.claim_version_for_round('/tmp', 'base', 14903)
print('GOT', got, 'RESERVED', calls)
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
assert.match(out, /RESERVED \['v118\.8'\]/,
  'the number a round derives from its round-number must be reserved before it is written - an unreserved number is one two '
  + 'rounds can both write, which is what 118.7.0 did on three merges. The probe said: ' + out.trim());
assert.match(out, /GOT v118\.9/,
  'and the landing takes the number the reservation gave it, not the one it derived - a taken number has to move the landing '
  + 'to the next free one. The probe said: ' + out.trim());
console.log('ok - the derived version is reserved before it is written, and a taken number moves the landing on');
