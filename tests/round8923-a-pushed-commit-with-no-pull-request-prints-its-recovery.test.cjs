// Round 8923 (worker 4), tooling: a pushed commit with no pull request is a dead end unless the script says how to leave it.
//
// w10's PR call failed with 422 "missing_field title" - its own empty title file - after the commit and push had worked.
// --resume only finishes a landing whose pull request exists, and re-landing the round would push a second commit for it,
// so the lane had to invent the recovery and ask whether that was allowed. The script knows the branch, the sha and the
// command; it prints them.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const PY = `
import json, sys
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(json.dumps({
  'full': m.pr_failure_recovery('w9-round10142', 'deadbeefcafe', 'missing_field title'),
  'bare': m.pr_failure_recovery('w4-round8923', 'abc123'),
}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: process.cwd(), encoding: 'utf8' }).trim().split('\n').pop());

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('the recovery names the branch, the commit and both commands', () => {
  const text = r.full.join('\n');
  assert.match(text, /w9-round10142/, 'the branch: ' + text);
  assert.match(text, /deadbeefcafe/, 'the commit sha: ' + text);
  assert.match(text, /gh pr create --head w9-round10142/, 'how to create the pull request: ' + text);
  assert.match(text, /land\.py --resume <number>/, 'and how to finish the landing once it has a number: ' + text);
  assert.match(text, /missing_field title/, 'and what GitHub said: ' + text);
});

check('it says nothing was lost, so a lane does not re-land and push a second commit', () => {
  const text = r.full.join('\n');
  assert.match(text, /Nothing was lost and nothing is merged/, text);
  assert.match(text, /--resume waits out a pending check, merges and proves the merge/, text);
});

check('a call with no detail still names the two commands', () => {
  const text = r.bare.join('\n');
  assert.match(text, /gh pr create --head w4-round8923/, text);
  assert.match(text, /--resume <number>/, text);
  assert.ok(!/GitHub said/.test(text), 'no invented detail line: ' + text);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
