// Round 8929 (worker 4), tooling: a refusal that names nothing is how a lane spends an hour on the wrong thing.
//
// A re-prepped tree is gated against the base it was just applied to, so the patch module has to declare that tree's
// hashes. When it does not - a prep that applies its edit and stops - the gate refuses, and until this round the line
// said only "the gate refused the re-prepped tree (exit 1), so nothing was committed" with no last lines. Round 8922 lost
// its first two attempts to exactly that. The sentence now names the module.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const PY = `
import json, sys
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(json.dumps({
  'reprepped': m.gate_refusal_sentence('the re-prepped tree', 1, ['/tmp/pRing.py']),
  'reprepped_none': m.gate_refusal_sentence('the re-prepped tree', 1),
  'prepared': m.gate_refusal_sentence('the prepared tree', 1, ['/tmp/pRing.py']),
}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: process.cwd(), encoding: 'utf8' }).trim().split('\n').pop());

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('a re-prepped refusal names the module and says what to do about it', () => {
  assert.match(r.reprepped, /the gate refused the re-prepped tree \(exit 1\)/, r.reprepped);
  assert.match(r.reprepped, /\/tmp\/pRing\.py/, 'the module: ' + r.reprepped);
  assert.match(r.reprepped, /must have been regenerated for that base/, r.reprepped);
  assert.match(r.reprepped, /patch <path>/, 'and the contract line to print: ' + r.reprepped);
  assert.match(r.reprepped, /Its last lines:$/, 'and it still ends where the gate output begins: ' + r.reprepped);
});

check('a re-prepped refusal with no module named says so rather than trailing off', () => {
  assert.match(r.reprepped_none, /\(no --patch was given\)/, r.reprepped_none);
});

// Round 8932 (worker 4), from main: this check used to assert the prepared-tree refusal was exactly the short sentence,
// on the reasoning that there is no re-prep to explain. That is wrong - the first gate reads the patch module too, and a
// module written on another tree is the most common cause of a first-attempt refusal. The module is named there now, so
// the check asserts what the sentence has to carry instead of how short it is.
check('a first-attempt refusal names the module too, because the module is what refused', () => {
  assert.match(r.prepared, /the gate refused the prepared tree \(exit 1\), so nothing was committed\./, r.prepared);
  assert.match(r.prepared, /\/tmp\/pRing\.py/, 'the module: ' + r.prepared);
  assert.match(r.prepared, /whole-file hashes/, r.prepared);
  assert.match(r.prepared, /Its last lines:$/, r.prepared);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
