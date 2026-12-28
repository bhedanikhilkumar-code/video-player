#!/usr/bin/env node
// GUARD-BUDGET: 15
// Round 13970 (w4), tooling: a test file that is not in the tree is refused by name, and a guard file that is not there is not the box.
//
// w16 reported runs green while running a guard file that does not exist. node's "Cannot find module" for the guard's OWN path is the
// same text as a missing dependency, so guard_verdict answered "the box, not the round" and a hole in the sample read as the machine's.
// This drives guard_verdict with the three outputs that must be told apart - the guard's own file missing, a dependency missing, and an
// assertion that did not hold - and the helper that finds the --test paths a tree does not carry.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

out = {}
out['has_helper'] = hasattr(land, 'no_such_test')
own = "Error: Cannot find module '/tmp/vbr/tests/round8508-the-sample-reports-its-headroom.test.cjs'"
dep = "Error: Cannot find module 'playwright'"
bad = "AssertionError [ERR_ASSERTION]: the card lists the newest first"
out['own_missing'] = list(land.guard_verdict('tests/round8508-the-sample-reports-its-headroom.test.cjs', 1, 0.4, 30, own))
out['dep_missing'] = list(land.guard_verdict('tests/round8508-the-sample-reports-its-headroom.test.cjs', 1, 0.4, 30, dep))
out['assertion'] = list(land.guard_verdict('tests/round8508-the-sample-reports-its-headroom.test.cjs', 1, 0.4, 30, bad))
d = tempfile.mkdtemp(prefix='round-such-test-')
open(os.path.join(d, 'here.test.cjs'), 'w').write('// x\n')
if out['has_helper']:
    out['absent'] = land.no_such_test(d, ['here.test.cjs', 'tests/gone.test.cjs'])
    out['present'] = land.no_such_test(d, ['here.test.cjs'])
else:
    out['absent'] = None
    out['present'] = None
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the verdicts could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
const src = fs.readFileSync(LAND, 'utf8');
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a guard file that is not in the tree is not the box', () => {
  assert.equal(r.own_missing[0], 'missing', 'a missing guard file was read as ' + r.own_missing[0]);
  assert.match(r.own_missing[1], /is not in this tree/, 'the sentence does not say the file is missing: ' + r.own_missing[1]);
});

check('a dependency that is not installed is still the box', () => {
  assert.equal(r.dep_missing[0], 'could-not-run', 'a missing dependency was read as ' + r.dep_missing[0]);
  assert.match(r.dep_missing[1], /module was not installed/, 'the sentence does not say what is missing: ' + r.dep_missing[1]);
});

check('an assertion that did not hold is still the round\'s', () => {
  assert.equal(r.assertion[0], 'failed', 'a real failure was read as ' + r.assertion[0]);
});

check('the landing can name the --test paths a tree does not carry', () => {
  assert.equal(r.has_helper, true, 'the landing has no no_such_test, so a --test naming nothing is only refused where it is run');
  assert.deepEqual(r.absent, ['tests/gone.test.cjs'], 'it answered ' + JSON.stringify(r.absent));
  assert.deepEqual(r.present, [], 'a file that is there was reported missing: ' + JSON.stringify(r.present));
});

check('the refusal says no such test file', () => {
  assert.match(src, /no such test file/, 'the refusal does not name the fault');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
