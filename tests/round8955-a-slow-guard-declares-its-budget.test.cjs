// Round 8955 (worker 4), tooling: a guard that is over the default budget is over budget, not red, and the sweep should stop
// reporting it as a problem once it declares what it costs.
//
// w16's sweep put tests/round660-variation.test.cjs at 12.68 s against the 5 s default. The 8501 shape is the fix: declare the
// measured cost in the guard's own header, where sweep-guards.py reads it, so the number is stated rather than inferred from a
// timeout. This checks the declaration parses, covers the measurement, and that the sweep still reads it that way.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const GUARD = 'tests/round660-variation.test.cjs';
const MEASURED = 12.68;

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('round660 declares a budget in its own header, where the sweep reads it', () => {
  const head = fs.readFileSync(path.join(root, GUARD), 'utf8').split('\n').slice(0, 20).join('\n');
  const m = head.match(/^\/\/\s*GUARD-BUDGET:\s*([0-9]+(?:\.[0-9]+)?)\s*s/m);
  assert.ok(m, 'no "// GUARD-BUDGET: <n> s" line in the first 20 lines of ' + GUARD);
  assert.ok(Number(m[1]) >= MEASURED, 'the declared budget ' + m[1] + ' s is under the measured ' + MEASURED + ' s');
});

check('the sweep still parses that form, so the declaration is not decoration', () => {
  const sweep = fs.readFileSync(path.join(root, 'scripts/sweep-guards.py'), 'utf8');
  assert.match(sweep, /GUARD_BUDGET = re\.compile\(r'\^\/\/\\s\*GUARD-BUDGET/, 'the sweep no longer reads // GUARD-BUDGET');
  assert.match(sweep, /DEFAULT_BUDGET = 5\.0/, 'the default budget moved, so the declaration may no longer be needed');
});

check('the page says --only is a substring, so a file list is a narrower selection', () => {
  const page = fs.readFileSync(path.join(root, 'docs/guard-discipline.md'), 'utf8');
  assert.match(page, /--only. takes a substring, not a file list/, 'the page does not say what --only takes');
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
