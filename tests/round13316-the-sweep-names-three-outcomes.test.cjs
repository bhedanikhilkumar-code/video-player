// Round 13316 (worker 4): the sweep names three outcomes, and an unfinished guard is not a red.
//
// A sweep whose only guard did not finish in its budget exited 0 - the same code as a sweep where everything passed - and the
// by-owner block listed that guard under "RED ... tell <lane>", which is an instruction to repair a guard nobody measured.
// Under-measurement reading as success is how a defect ships while the guard count says green. This guard drives the real
// script against three control guards and requires the three outcomes to be told apart, in the exit code and in the words.
//
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');

// Three controls: one that passes, one that fails an assertion, one that outlives the wall.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-sweep-'));
fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'tests', 'fast.test.cjs'), 'console.log("ok");\n');
fs.writeFileSync(path.join(tmp, 'tests', 'red.test.cjs'), 'throw new Error("boom");\n');
fs.writeFileSync(path.join(tmp, 'tests', 'slow.test.cjs'), 'setTimeout(() => { console.log("slow"); }, 9000);\n');

function run(keep) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round-sweep-run-'));
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  for (const name of keep) fs.copyFileSync(path.join(tmp, 'tests', name), path.join(dir, 'tests', name));
  const res = spawnSync('python3', [sweep, '--root', dir, '--budget', '1', '--timeout', '2'], { encoding: 'utf8' });
  return { code: res.status, text: (res.stdout || '') + (res.stderr || '') };
}

// 1. Everything passed: exit 0, and nothing is called red or unfinished.
const green = run(['fast.test.cjs']);
assert.equal(green.code, 0, 'a sweep where every guard passed exits 0: ' + green.text);
assert.match(green.text, /1 fine/, 'and says so: ' + green.text);
assert.ok(!/RED unowned|DID NOT FINISH/.test(green.text), 'and names nothing red or unfinished: ' + green.text);

// 2. A guard that did not finish: exit 2, named as unfinished, and NOT routed to a lane as a red.
const slow = run(['fast.test.cjs', 'slow.test.cjs']);
assert.equal(slow.code, 2, 'a sweep whose only unfinished guard is not red exits 2, not 0 and not 1: ' + slow.text);
assert.match(slow.text, /did not finish/, 'and the count line says a guard did not finish: ' + slow.text);
assert.match(slow.text, /DID NOT FINISH/, 'and the by-owner block heads it as unfinished: ' + slow.text);
assert.ok(!/RED unowned[^\n]*slow\.test/.test(slow.text),
  'and never lists the unfinished guard as a red to be fixed: ' + slow.text);

// 3. A red guard: exit 1, named red, and it is still a red when an unfinished one is beside it.
const red = run(['fast.test.cjs', 'red.test.cjs']);
assert.equal(red.code, 1, 'a red guard exits 1: ' + red.text);
assert.match(red.text, /RED unowned[^\n]*red\.test/, 'and is routed to its owner as a red: ' + red.text);
const both = run(['fast.test.cjs', 'red.test.cjs', 'slow.test.cjs']);
assert.equal(both.code, 1, 'a red beside an unfinished guard is still a red run: ' + both.text);
assert.match(both.text, /RED unowned[^\n]*red\.test/, 'the red is named: ' + both.text);
assert.match(both.text, /DID NOT FINISH/, 'and the unfinished one is named separately: ' + both.text);
assert.ok(!/RED unowned[^\n]*slow\.test/.test(both.text),
  'and the unfinished guard is not in the red list: ' + both.text);

console.log('PASS the sweep tells passed, red and did-not-finish apart: exit 0, 1 and 2, and an unfinished guard is never routed as a red');
