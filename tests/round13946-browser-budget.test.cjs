#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 13946 (w4), tooling: a browser guard's default budget is 120 s - 60 killed honest green guards under pool load.
//
// w19 measured three honest green browser guards at 79.0, 82.0 and 82.0 s under pool load, three at a time; a 60 s default kills all
// three, and a guard that declares its own budget above 120 must keep it. This reads the module's own default and drives guard_budget
// with it, so the answer is the number the landing will use.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const HARNESS = String.raw`
import importlib.util, json, os, sys
spec = importlib.util.spec_from_file_location('land', os.path.join(sys.argv[1], 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
undeclared = '// a browser guard with no GUARD-BUDGET line\n'
declared = '// GUARD-BUDGET: 200 s\n'
print(json.dumps({
    'default': land.BROWSER_BUDGET,
    'undeclared_browser': land.guard_budget(undeclared, land.BROWSER_BUDGET, 'tests/x.browser.cjs'),
    'declared_browser': land.guard_budget(declared, land.BROWSER_BUDGET, 'tests/x.browser.cjs'),
    'node_default': land.NODE_BUDGET,
}))
`;
const run = spawnSync('python3', ['-B', '-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the budget could not be read :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the default a browser guard gets is 120 s', () => {
  assert.equal(r.default, 120, 'the browser default is ' + r.default + ' s');
  assert.equal(r.undeclared_browser, 120, 'an undeclared browser guard is held to ' + r.undeclared_browser + ' s');
});

check('a guard that declares its own budget keeps it', () => {
  assert.equal(r.declared_browser, 200, 'a declared 200 s budget became ' + r.declared_browser + ' s');
});

check('the node default is untouched', () => {
  assert.equal(r.node_default, 30, 'the node default moved to ' + r.node_default + ' s');
});
check('the guard main named as the one the default killed takes the default', () => {
  // round9432 alone on an idle box: 64 s, PASS (measured 20:27). It declares no budget of its own, so the default is what it gets -
  // at 60 s it was killed in every sample that picked it, which is the hole this round closes.
  const named = path.join(ROOT, 'tests', 'round9432-whats-new-order-is-not-the-alphabet.browser.cjs');
  const text = fs.readFileSync(named, 'utf8');
  assert.ok(!/GUARD-BUDGET/.test(text), 'round9432 now declares its own budget, so this round no longer decides its default');
  assert.ok(r.default >= 64, 'the default (' + r.default + ' s) is under the 64 s this guard takes alone');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
