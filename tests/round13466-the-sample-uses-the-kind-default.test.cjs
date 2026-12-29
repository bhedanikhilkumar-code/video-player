// The sample gives a guard the budget its KIND earns, not the sample's own constant.
//
// 13381 added the kind default to guard_budget - 60 s for a browser guard, 30 s for a node one - and guards_naming kept
// passing its own 30.0, so the kind branch was never reached: no browser guard without a declaration has ever had 60 s in a
// landing. 7518, 9227, 419 and 10271 are all that defect - each was measured against 30 s, each passes when given time.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').pop());

test('the sample leaves the budget to guard_budget instead of supplying its own constant', () => {
  const sig = py('str(__import__("inspect").signature(land.guards_naming))');
  assert.match(sig, /budget=None/, 'guards_naming must not pass a budget of its own: ' + sig);
});

test('a browser guard that declares nothing gets the browser default, a node guard the node default', () => {
  const r = py('[land.guard_budget("", None, "tests/x.browser.cjs"), land.guard_budget("", None, "tests/x.test.cjs"), land.BROWSER_BUDGET, land.NODE_BUDGET]');
  assert.deepStrictEqual(r, [60.0, 30.0, 60.0, 30.0], 'the kind defaults: ' + JSON.stringify(r));
});

test('and a declaration still beats the kind default', () => {
  const r = py('[land.guard_budget("// GUARD-BUDGET: 85 s\\n", None, "tests/x.browser.cjs"), land.guard_budget("// GUARD-BUDGET: 12 s\\n", None, "tests/x.test.cjs")]');
  assert.deepStrictEqual(r, [85.0, 12.0], 'a declared budget wins over the kind default: ' + JSON.stringify(r));
});
