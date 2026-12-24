// Round 13312 (worker 4): the base-hash check reads every round's module, and a whole-file declaration counts.
//
// A stack's preflight was handed only the last round's module, so the other rounds' files looked undeclared and the stack
// refused with "the patch does not declare the base hash of tests/round12467-...test.cjs" - a sentence that named a file the
// module next to it declared, as WHOLEFILE_0, with exactly the sha256 the refusal asked for as BASEFILE_0. Two defects in one
// check: it read one module where a stack has several, and it recognised one declaration name where a module may write the
// other. This guard drives both through the real functions.
//
// GUARD-BUDGET: 20 s
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const scripts = path.join(root, 'scripts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-stackpatch-'));

const HASH = 'b7f112ecce3821768c4ae00a023f5bfb77d1df217adb3c471314b41f36eba583';
const OTHER = '0'.repeat(64);
const P = 'tests/round12467-the-wait-asks-the-abandonment-rule.test.cjs';
fs.writeFileSync(path.join(tmp, 'basefile.py'), 'BASEFILE_0 = "' + P + ' ' + HASH + '"\n');
fs.writeFileSync(path.join(tmp, 'wholefile.py'), 'WHOLEFILE_0 = "' + P + ' ' + HASH + ' ' + OTHER + '"\n');
fs.writeFileSync(path.join(tmp, 'wrong.py'), 'BASEFILE_0 = "' + P + ' ' + OTHER + '"\n');

const script = [
  'import sys, json',
  'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
  'import land',
  'class A: pass',
  'out = {}',
  'a = A(); a.patch = ["last.py"]; a.rounds = [{"patch": ["one.py"]}, {"patch": ["two.py"]}, {"patch": ["last.py"]}]',
  'out["stack"] = land.patches_for_check(a)',
  'b = A(); b.patch = ["solo.py"]; b.rounds = []',
  'out["single"] = land.patches_for_check(b)',
  'c = A(); c.patch = ["fallback.py"]; c.rounds = [{"patch": []}]',
  'out["empty_rounds"] = land.patches_for_check(c)',
  'out["basefile"] = land._declared_hashes([' + JSON.stringify(path.join(tmp, 'basefile.py')) + '])',
  'out["wholefile"] = land._declared_hashes([' + JSON.stringify(path.join(tmp, 'wholefile.py')) + '])',
  'out["wrong"] = land._declared_hashes([' + JSON.stringify(path.join(tmp, 'wrong.py')) + '])',
  'print(json.dumps(out))',
].join('\n');
const res = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
assert.equal(res.status, 0, 'the functions run: ' + (res.stdout || '') + (res.stderr || ''));
const out = JSON.parse(res.stdout.trim().split('\n').pop());

assert.deepEqual(out.stack, ['one.py', 'two.py', 'last.py'],
  'a stack checks every round\'s module, not the last: ' + JSON.stringify(out.stack));
assert.deepEqual(out.single, ['solo.py'], 'a single round checks its own module: ' + JSON.stringify(out.single));
assert.deepEqual(out.empty_rounds, ['fallback.py'],
  'a round list with no modules falls back to the module named on the command line: ' + JSON.stringify(out.empty_rounds));

assert.equal(out.basefile[P], HASH, 'BASEFILE_n declares the base hash: ' + JSON.stringify(out.basefile));
assert.equal(out.wholefile[P], HASH, 'WHOLEFILE_n declares the same base hash for the same path: ' + JSON.stringify(out.wholefile));
assert.equal(out.basefile[P], out.wholefile[P],
  'the two names are the same evidence: ' + JSON.stringify([out.basefile, out.wholefile]));
assert.notEqual(out.wrong[P], HASH, 'a wrong base hash is still a wrong base hash: ' + JSON.stringify(out.wrong));

console.log('PASS a stack is checked against every round\'s module, and a whole-file declaration carries the same base evidence as a BASEFILE one');
