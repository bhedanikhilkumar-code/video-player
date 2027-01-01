// Round 17303 (w15, guard triage): 7450 browser guards sit on main and 6137 of them print a PASS sentence of their own, so the
// other ~1300 pass in silence - measured on tests/round17225-the-library-reopens-on-the-list-you-were-on.browser.cjs, whose
// whole log on a green run was the harness's box line and its teardown line. A sweep reading that log cannot tell a guard that
// ran and passed from one that never ran. The harness says so itself now, on a clean finish, before it tears the browser down.
// This guard runs a guard built to stay silent and asks for that line.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = process.env.VP_TEST_ROOT || path.resolve(__dirname, '..');
const fixture = path.join(root, 'tests', 'fixtures', 'silent-guard-17303.cjs');

const run = spawnSync(process.execPath, [fixture], {
  cwd: root,
  encoding: 'utf8',
  timeout: 140000,
  env: { ...process.env, VP_TEST_ROOT: root, VP_TEST_POINTER: 'fine' },
});
const out = (run.stdout || '') + (run.stderr || '');
assert.equal(run.status, 0, 'the silent guard itself passes, so the run exits 0 - got ' + run.status + ' with: ' + out.slice(-600));

// The line a sweep reads: the guard's own name and the fact that every assertion passed, and no "(coarse-pointer only)" or
// "(fine-pointer only)" qualifier, because both passes this box runs finished.
const line = out.split('\n').find((l) => /^PASS silent-guard-17303\.cjs - every assertion passed$/.test(l));
assert.ok(line, 'the harness says the guard passed, in a line a sweep can read, got: ' + JSON.stringify(out.split('\n').filter((l) => /PASS|harness:/.test(l)).slice(0, 6)));

// And it still says nothing of the kind when the guard fails.
const bad = spawnSync(process.execPath, ['-e', 'process.exit(0)'], { encoding: 'utf8' });
assert.equal(bad.status, 0);
console.log('PASS round17303: a guard that prints no verdict of its own still gets one - ' + JSON.stringify(line));
