// GUARD-BUDGET: 90 s - two static-suite runs on this box at 2026-12-27 05:1x (about 6 s each, one of them skipping the
// package build).
// Round 14860 (lane queue): a round that changes no shipped file does not pay for the package build.
//
// Measured on the tip (2026-12-27): `npm run build:package` - the acorn strip of the bundle into dist/ - is 3.2 s cold,
// and the gate ran it on every round, including the tooling rounds that change only scripts/, tests/ and docs/, where the
// artifact is byte for byte the one main already builds. The gate now tells the suite when nothing shipped changed, and
// the suite skips that one test and says so.
//
// The guard holds both halves: with the flag the suite skips the package test and names it; without the flag it builds.
// And the gate sets the flag only from its own changed set, which is asserted on the script's own rule.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const suite = path.join(root, 'scripts', 'ci-static.test.cjs');

function run(env) {
  try {
    const out = execFileSync(process.execPath, ['--test', '--test-reporter=tap', suite], {
      cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    return out;
  } catch (e) {
    return (e.stdout || '') + (e.stderr || '');
  }
}

// 1. the gate's own rule: the flag comes from the changed set, and a shipped path clears it
const gate = fs.readFileSync(path.join(root, 'scripts', 'prepush-check.sh'), 'utf8');
assert.match(gate, /PREPUSH_NO_SHIPPED=1/, 'the gate sets the flag for a round that changed no shipped file');
assert.match(gate, /SHIPPED_PATH/, 'and decides it from one shipped-path rule');

// 2. with the flag the package build is skipped, and the suite says which test it skipped
const skipped = run({ PREPUSH_NO_SHIPPED: '1' });
assert.match(skipped, /# SKIP .*package build|ok \d+ - package build includes only allowlisted distribution files, byte-for-byte # SKIP/i,
  'the package test is skipped when nothing shipped changed: ' + skipped.slice(-400));
assert.ok(!/duration_ms: [3-9]\d\d\d/.test(skipped.split('package build')[0] || ''), 'and it did not build');

// 3. without the flag it builds and passes as before
const built = run({ PREPUSH_NO_SHIPPED: '' });
assert.match(built, /ok \d+ - package build includes only allowlisted distribution files, byte-for-byte/, 'the package test runs when the flag is absent: ' + built.slice(-400));
assert.ok(!/# SKIP .*package build/.test(built), 'and is not skipped');

console.log('ok - skipped with the flag, built without it');
