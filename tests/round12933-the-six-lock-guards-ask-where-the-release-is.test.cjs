// GUARD-BUDGET: 60 s - it runs the six guards it repairs, one after another, and each is about a second.
//
// Round 12933 (w4): the six lock guards ask where the release is, not what it is called.
//
// The nightly sweep found six guards red that were green this morning. Round 12897 moved the lock and claim releases into
// release_lock_phased and release_claims_phased so they could print a phase before they run, and those six find the release by
// searching the source for the literal `release_lock(tok` or `atexit.register(release_lock, tok)`. The release is still there,
// in the same place, under a name that now also prints.
//
// This is the round's own test, and it is deliberately not another text assertion: it runs the six repaired guards and holds
// that each one passes. A repair that made a guard pass by weakening it would show here as a pass, so the six keep their own
// assertions - ordering, distance bounds and messages - and this only proves the set is green.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const GUARDS = [
  'tests/round11508-the-early-lock-is-given-back.test.cjs',
  'tests/round11610-an-abandoned-lock-is-broken-in-the-same-call.test.cjs',
  'tests/round11618-two-bundles-land-side-by-side.test.cjs',
  'tests/round11338-the-gap-report-runs-with-the-lock-back.test.cjs',
  'tests/round12456-the-lock-goes-back-before-anything-else.test.cjs',
  'tests/round12878-the-finish-names-its-tail.test.cjs',
];

const env = Object.assign({}, process.env, { NODE_PATH: process.env.NODE_PATH || path.join(ROOT, 'node_modules') });
const failed = [];
for (const rel of GUARDS) {
  const run = spawnSync('node', [rel], { cwd: ROOT, encoding: 'utf8', timeout: 40000, env });
  if (run.status !== 0) {
    failed.push(rel + ': ' + String(run.stdout || '').split('\n').filter((l) => /AssertionError|Error:/.test(l)).slice(-1)[0]);
  }
}

assert.deepEqual(failed, [], 'every one of the six lock guards passes against the current land.py: ' + JSON.stringify(failed));

// and the set is the six, not a shorter list that would pass by having nothing in it
assert.equal(GUARDS.length, 6, 'the six guards are the six');
for (const rel of GUARDS) {
  assert.ok(require('node:fs').existsSync(path.join(ROOT, rel)), 'the guard is still on disk: ' + rel);
}

console.log('round 12933: the six lock guards pass, finding the release by shape rather than by name');
