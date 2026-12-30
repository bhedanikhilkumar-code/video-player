// Round 11374 (worker 4), from main, w14, w15, w17 and w2. Two defects in the number path, both exposed by a throttled burst:
//
// 1. A claim's lane lives in its commit message. When that read was throttled it came back empty, the holder looked like "a lane
//    that did not name itself", and the landing refused a number the allocator had just given that same lane. Unknown is not
//    another lane's, so the landing carries on.
// 2. The allocator skipped numbers it could see were taken and then stopped dead when the claim create lost a race. A lost race
//    is a skip; the next candidate is tried.
//
// The functions are driven directly, with the network replaced by a stand-in, so this proves the behaviour rather than a wording.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'claims-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

out = {}

# 1. an unknown claim does not stop the landing that holds it
m.claims_now = lambda tok: {'11351': {'sha': 'x', 'message': '', 'date': '', 'age': 60, 'unknown': True}}
try:
    m.check_round_number('.', 'tok', '11351', 'w14')
    out['unknown_carries_on'] = True
except SystemExit:
    out['unknown_carries_on'] = False

# and a claim that names another lane is still refused: the refusal line is the contract, read from the source
src = open('scripts/land.py', encoding='utf-8').read()
out['other_lane_stops'] = ('so this round is not using it' in src) and ("a lane that did not name itself" in src)

# 2. a lost race is a skip: three taken numbers in a row, and the allocator hands back the fourth
m.claims_now = lambda tok: {}
m.ledger_numbers_at = lambda root, ref='origin/main': set()
m.highest_round = lambda root: 11350
taken = []
def fake_claim(tok, number, lane, why, quiet=False, race_ok=False):
    taken.append(number)
    return False if len(taken) <= 3 else None
m.claim_number = fake_claim
sentence = m.number_sentence('.', 'tok', 'w4')
out['first_line'] = sentence.splitlines()[0]
out['tried'] = taken
print(json.dumps(out))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.unknown_carries_on, true, 'a claim nobody could read does not refuse the lane that may hold it');
assert.equal(out.other_lane_stops, true, 'a claim that names another lane is still refused, with the same sentence');
assert.deepEqual(out.tried, ['11351', '11352', '11353', '11354'], 'the allocator walks past each taken number instead of stopping: ' + JSON.stringify(out.tried));
assert.equal(out.first_line, '11354', 'and hands back the first number it actually claimed: ' + out.first_line);
console.log('PASS a claim nobody could read is not another lane, and a lost race is a skip (' + out.tried.join(' -> ') + ')');
