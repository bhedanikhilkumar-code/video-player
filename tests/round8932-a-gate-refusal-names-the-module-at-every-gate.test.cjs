// Round 8932 (worker 4), tooling: the gate refuses in three places, and only one of them named the module it gated.
//
// The prepared tree before the lock, the re-applied tree and the re-prepped tree inside it - all three read the patch
// module, and the module is what declares the whole-file hashes a change may move. A module written on another tree
// declares hashes this tree does not have, which is the usual cause of a refusal that looks like a defect in the change.
// This asks the function itself, for every gate, so a gate added later cannot quietly go back to naming nothing.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const WHERE = ['the prepared tree', 'the re-applied tree', 'the re-prepped tree'];
const PY = `
import json, sys
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
w = ${JSON.stringify(WHERE)}
print(json.dumps({
  'sentences': [[x, m.gate_refusal_sentence(x, 1, ['/tmp/pRing.py'])] for x in w],
  'none': m.gate_refusal_sentence('the prepared tree', 1),
}))
`;
const out = execFileSync('python3', ['-B', '-c', PY], { cwd: process.cwd(), encoding: 'utf8' }).trim().split('\n').pop();
const r = JSON.parse(out);

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('every gate site names the module it gated', () => {
  assert.equal(r.sentences.length, WHERE.length, 'expected one sentence per gate site');
  for (const [where, sentence] of r.sentences) {
    assert.match(sentence, /^the gate refused /, 'not a refusal for ' + where + ': ' + sentence);
    assert.ok(sentence.includes(where), 'the refusal for ' + where + ' does not name the tree: ' + sentence);
    assert.match(sentence, /\/tmp\/pRing\.py/, 'the refusal for ' + where + ' does not name the module: ' + sentence);
    assert.match(sentence, /patch module/, 'the refusal for ' + where + ' does not say what the module is: ' + sentence);
    assert.match(sentence, /Its last lines:$/, 'the refusal for ' + where + ' does not end where the gate output begins: ' + sentence);
  }
});

check('a refusal with no module named says so rather than trailing off', () => {
  assert.match(r.none, /\(no --patch was given\)/, r.none);
});

check('a tree applied inside the lock is told to regenerate, and a first attempt is told what refused', () => {
  const by = Object.fromEntries(r.sentences);
  assert.match(by['the re-prepped tree'], /must have been regenerated for that base/, by['the re-prepped tree']);
  assert.match(by['the re-applied tree'], /must have been regenerated for that base/, by['the re-applied tree']);
  assert.match(by['the prepared tree'], /whole-file hashes/, by['the prepared tree']);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
