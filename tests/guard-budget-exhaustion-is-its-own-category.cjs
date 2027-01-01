// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w4's round14189: a guard that ran out of its declared budget is not one this landing broke.
//
// A guard killed at its own budget is recorded in `over` and appended to `failed`, and the verdict then compared it against the
// base like any red: a guard that passes on the base and is killed here came back as "guards that pass on the base and fail on
// this tree, so this landing broke them". w4's round14189 was refused on exactly that - a 30 s budget that ended at 30.1 s
// under contention - and the sentence sent the lane to fix code it had not broken.
//
// This guards the split and the sentence directly: given a failed set with one budget-killed guard and one real red, the killed
// one must come out in its own category, the sentence must say it ran out of its declared budget, and it must not call it a
// broken landing.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('land_under_test', 'scripts/land.py')
mod = importlib.util.module_from_spec(spec)
sys.modules['land_under_test'] = mod
try:
    spec.loader.exec_module(mod)
except SystemExit:
    pass
except Exception as e:
    print(json.dumps({'error': '%s: %s' % (type(e).__name__, e)}))
    raise SystemExit(0)
split = getattr(mod, 'split_budget_exhausted', None)
sentence = getattr(mod, 'budget_exhausted_sentence', None)
if split is None or sentence is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
failed = ['tests/round14189-a-guard-that-ends-at-its-budget.test.cjs', 'tests/round14001-a-real-red.test.cjs']
over = [('tests/round14189-a-guard-that-ends-at-its-budget.test.cjs', 30.1)]
exhausted, real = split(failed, over)
print(json.dumps({'exists': True, 'exhausted': exhausted, 'real': real, 'sentence': sentence(exhausted, over)}))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('the budget-exhaustion split could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());

assert.equal(res.exists, true,
  'scripts/land.py has no split for guards that ran out of their declared budget, so a kill at the budget still reaches the '
  + 'base comparison and reads as "this landing broke them": ' + JSON.stringify(res).slice(0, 600));
assert.deepEqual(res.exhausted, ['tests/round14189-a-guard-that-ends-at-its-budget.test.cjs'],
  'the guard that ended at its budget must come out in its own category: ' + JSON.stringify(res).slice(0, 600));
assert.deepEqual(res.real, ['tests/round14001-a-real-red.test.cjs'],
  'and a red that did not run out of budget must stay a red: ' + JSON.stringify(res).slice(0, 600));
assert.match(res.sentence, /ran out of (its|their) declared budget/,
  'the sentence must name what happened: ' + res.sentence);
assert.match(res.sentence, /round14189-a-guard-that-ends-at-its-budget/,
  'and which guard: ' + res.sentence);
assert.doesNotMatch(res.sentence, /so this landing broke them/,
  'a kill at the budget measured nothing, so it must never be reported as the landing breaking it: ' + res.sentence);

console.log('ok - a guard that ran out of its declared budget is split out of the reds and named as a hole in the sample');
