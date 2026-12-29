#!/usr/bin/env node
// Round 13381 (downloader lane). The census measured five undeclared browser guards at 28.5, 36.1, 36.6, 36.8 and 47.0 s, all
// passing - four past the 30 s default and one past 45. A default that fails four guards in five is not conservative, it is a
// default that aborts landings. The split is by the guard's own name, so a browser guard written tomorrow with no declaration
// lands on 60 without anyone remembering this round. Node guards keep 30, which is where the old number came from.
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = (expr, env) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8', env: { ...process.env, VP_LAND_REEXEC: '1', ...(env || {}) } }).trim().split('\n').pop());

assert.equal(py('land.guard_budget("// no declaration here\\n", None, "tests/x.browser.cjs")'), 60,
  'a browser guard that declares nothing gets sixty');
assert.equal(py('land.guard_budget("// no declaration here\\n", None, "tests/x.test.cjs")'), 30,
  'a node guard that declares nothing keeps thirty');
assert.equal(py('land.guard_budget("// GUARD-BUDGET: 20 s\\n", None, "tests/x.browser.cjs")'), 20,
  'a declaration still wins over either default');
assert.equal(py('land.guard_budget("// no declaration\\n", 1.0, "tests/x.browser.cjs")'), 1.0,
  'and an explicit default passed by a caller still wins, so a fixture can keep a small clock');
assert.equal(py('land.guard_budget("// no declaration\\n", None, "tests/x.browser.cjs")', { VP_BROWSER_BUDGET: '75' }), 75,
  'the browser default is overridable, so a lane can measure rather than argue');

const source = require('node:fs').readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
for (const part of [/guard_budget\(src, budget, rel\)/, /guard_budget\(_src, budget, _rel\)/,
                    /guard_budget\(_item\[2\], budget, _item\[1\]\)/]) {
  assert.match(source, part, 'every call site passes the guard\'s own name, so the split reaches the run: ' + part);
}
assert.match(source, /BROWSER_BUDGET = float\(os\.environ\.get\('VP_BROWSER_BUDGET', '60'\)\)/, 'and the default is one constant');

console.log('round13381: a browser guard that declares nothing gets sixty seconds, a node guard keeps thirty, and a declaration still wins');
