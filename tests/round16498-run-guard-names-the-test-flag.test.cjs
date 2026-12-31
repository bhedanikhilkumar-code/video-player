// GUARD-BUDGET: 30 s - measured 2 s in this box's own pool on 2026-12-30 (one python start), plus margin.
// Round 16498 (w13): --run-guard without --test says which flag it needs.
//
// The refusal said "a lane bisecting a guard reads the output above" and never said the flag was missing, so a lane that ran
// --run-guard alone got the refusal, no guard output, and read it as the guard not running on this box - I did, twice, and went
// looking for a runner defect that was not there.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const guard = 'tests/round16497-the-postmerge-check-runs-on-its-files.test.cjs';

const run = spawnSync('python3', [LAND, '--run-guard', guard, '--repo-dir', ROOT], {
  cwd: ROOT, encoding: 'utf8', timeout: 25000,
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_LAND_REEXEC: '1' },
});
const out = String(run.stdout || '') + String(run.stderr || '');
assert.equal(run.status, 3, 'the refusal should still exit 3 so no exit code is read as a landing: ' + out.slice(-400));
assert.match(out, /needs --test/, 'the refusal should name the flag it needs, and it says: ' + out.slice(-400));
assert.match(out, /--test <file>/, 'the refusal should show the shape to run, and it says: ' + out.slice(-400));

console.log('round 16498: --run-guard without --test names the flag it needs and the shape that runs a guard');
