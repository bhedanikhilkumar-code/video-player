// GUARD-BUDGET: 30 s
// Round 16875 (w4): a --from-gate finish takes the gate sample, unless a sampled guard names a file this round touches.
//
// The wall: a finish paid the gate (35-40 s) plus a 3-guard sample (60-90 s) plus the round test, and the base moves every
// minute or two - so the split path the desk needs could not fit a 120 s call, and three lanes sat on it in one day. The gate has
// already sampled this tree; the only question a finish has to answer is whether that sample still speaks for this round. It does
// when none of the sampled guards names a file this round touches. When one does, the finish refuses by name rather than finish on
// a verdict earned on different bytes.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, os, sys, tempfile
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

d = tempfile.mkdtemp(prefix='samplereuse-')
os.makedirs(os.path.join(d, 'tests'))
open(os.path.join(d, 'player.js'), 'w').write('window.PROBE = 1;\\n')
open(os.path.join(d, 'tests', 'round1-unrelated.test.cjs'), 'w').write("console.log('reads nothing of ours');\\n")
open(os.path.join(d, 'tests', 'round2-ours.test.cjs'), 'w').write("const fs = require('node:fs');\\nfs.readFileSync('player.js', 'utf8');\\n")

out = {}
# A: the gate sample is about other files - reuse it, no refusal
ran, refusal = land.sample_reuse_for_finish({'sample': {'ran': ['tests/round1-unrelated.test.cjs'], 'tree': 'a' * 40}},
                                            d, ['player.js'])
out['reuse'] = {'ran': sorted(ran), 'refusal': refusal}
# B: a sampled guard names our file - refuse, and name it
ran, refusal = land.sample_reuse_for_finish({'sample': {'ran': ['tests/round1-unrelated.test.cjs',
                                                               'tests/round2-ours.test.cjs'], 'tree': 'a' * 40}},
                                            d, ['player.js'])
out['clash'] = {'ran': sorted(ran), 'refusal': refusal}
# C: a report with no sample at all - the ordinary landing, nothing reused and nothing refused
ran, refusal = land.sample_reuse_for_finish({}, d, ['player.js'])
out['none'] = {'ran': sorted(ran), 'refusal': refusal}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report each decision: ' + out.slice(-500));
const v = JSON.parse(m[1]);
assert.deepEqual(v.reuse.ran, ['tests/round1-unrelated.test.cjs'],
  'a sample about other files is reused as it is - that is the 60-90 s the finish stops paying');
assert.equal(v.reuse.refusal, null, 'and nothing is refused: ' + v.reuse.refusal);
assert.deepEqual(v.clash.ran, [], 'a sample that names our file is not reused at all: ' + JSON.stringify(v.clash.ran));
assert.match(String(v.clash.refusal), /round2-ours\.test\.cjs/,
  'and the refusal names the guard that reads this round bytes, so the lane knows to re-gate: ' + v.clash.refusal);
assert.deepEqual(v.none.ran, [], 'a report with no sample reuses nothing: ' + JSON.stringify(v.none.ran));
assert.equal(v.none.refusal, null, 'and refuses nothing - an ordinary landing takes the ordinary path');
console.log('ok - the gate sample is reused when it speaks for this round, and refused by name when it does not');
