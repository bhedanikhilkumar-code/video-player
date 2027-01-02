// GUARD-BUDGET: 30 s
// Round 155xx (w13), from main and w16's 15536: a fresh round's guard is written by its own prep, so the --test check may not refuse it
// before the prep has run.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes("_absent = [] if args.prep else no_such_test(root, args.test)"),
  'with a --prep the test check must wait: the prep is what writes the test a fresh round is proved by');
assert.ok(src.includes('still not in this tree after the prep ran'),
  'and it must be asked once the prep has run, so a prep that never writes the test is still refused');
const at = src.indexOf('_absent = [] if args.prep');
const before = src.slice(Math.max(0, at - 3000), at);
assert.ok(!before.includes('stop(2, \'no such test file'), 'no earlier check may refuse the test before the prep');
console.log('ok - the --test check waits for the prep');
