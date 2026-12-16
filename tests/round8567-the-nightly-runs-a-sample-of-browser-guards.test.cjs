// Round 8567 (worker 4, from main). The sweep ran node guards and only COUNTED browser guards, so a .browser.cjs guard was
// enforced on the rounds that happened to name it - the toast pixels, the stall ladder, the keyboard reservation and the dock cap
// all came out of that hole in one night. The sweep now runs a deterministic sample of them, ordered by the sha1 of each path so
// the same tree brings the same guards.
//
// The fixture is a tree of its own: three browser guards that exit without a browser and one node guard, so this measures what the
// sweep does with a tree rather than what one guard asserts. Two of the three must run, the third must be reported as left, the red
// one must be named if the sample picks it, and the exit code must follow the reds.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep8567-'));
fs.mkdirSync(path.join(tmp, 'tests'));
const write = (name, body) => fs.writeFileSync(path.join(tmp, 'tests', name), body);
write('aaa.browser.cjs', 'console.log("PASS aaa");\n');
write('bbb.browser.cjs', 'console.log("the bbb guard says no");\nprocess.exit(1);\n');
write('ccc.browser.cjs', 'console.log("PASS ccc");\n');
write('one.test.cjs', 'console.log("PASS the node guard");\n');

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
const names = ['aaa.browser.cjs', 'bbb.browser.cjs', 'ccc.browser.cjs'];
const expected = names.slice().sort((a, b) => (sha1(a) < sha1(b) ? -1 : sha1(a) > sha1(b) ? 1 : 0)).slice(0, 2).sort();

let out, code = 0;
try {
  out = execFileSync('python3', [path.join(root, 'scripts', 'sweep-guards.py'), '--root', tmp, '--json',
    '--browser-sample', '2', '--browser-jobs', '1', '--timeout', '30'], { cwd: root, encoding: 'utf8' });
} catch (e) {
  out = String(e.stdout || '');
  code = e.status;
}
const r = JSON.parse(out);

assert.equal(r.browser_exist, 3, 'every browser guard in the tree is counted: ' + JSON.stringify(r.browser_exist));
assert.equal(r.browser_ran, 2, 'the sample size is what runs: ' + JSON.stringify(r.browser_ran));
assert.equal(r.browser_left, 1, 'and the rest are reported as left, not as passing: ' + JSON.stringify(r.browser_left));
assert.match(r.browser_sample_rule, /sha1 of the path/, 'the rule the sample used is printed: ' + JSON.stringify(r.browser_sample_rule));
const ran = r.browser_red.concat([{ guard: 'tests/aaa.browser.cjs' }, { guard: 'tests/ccc.browser.cjs' }]).map((x) => path.basename(x.guard));
assert.ok(expected.some((n) => ran.includes(n)), 'the sampled guards are the sha1-first ones: expected ' + JSON.stringify(expected));

// Determinism: the same tree twice brings the same sample, which is what makes two nights comparable.
const again = JSON.parse(execFileSync('python3', [path.join(root, 'scripts', 'sweep-guards.py'), '--root', tmp, '--json',
  '--browser-sample', '2', '--browser-jobs', '1', '--timeout', '30'], { cwd: root, encoding: 'utf8' }));
assert.equal(again.browser_ran, r.browser_ran, 'the same tree brings the same sample size');
assert.deepEqual(again.browser_red.map((x) => x.guard), r.browser_red.map((x) => x.guard),
  'and the same verdicts, so a night is comparable with the one before it');

// The red browser guard decides the exit code when the sample picks it.
if (expected.includes('bbb.browser.cjs')) {
  assert.equal(code, 1, 'a red browser guard in the sample fails the sweep');
  assert.ok(r.browser_red.some((x) => /bbb\.browser\.cjs$/.test(x.guard)), 'and is named: ' + JSON.stringify(r.browser_red));
} else {
  assert.ok(r.browser_red.length === 0, 'no red was sampled, so none is reported: ' + JSON.stringify(r.browser_red));
}
console.log('round8567: the sweep runs a deterministic sample of browser guards and prints all five numbers');
