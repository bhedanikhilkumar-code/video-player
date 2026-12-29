// The publish step must never move the registry's latest tag backwards: a queued run for an
// older tag can reach the front after a newer version has already published. These cases run the
// real guard block out of scripts/publish-release.sh against a stubbed npm, so the abort path is
// proven, not assumed.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'scripts', 'publish-release.sh'), 'utf8');
const block = script.match(/# latest-guard: start\n([\s\S]*?)\n\s*# latest-guard: end/);
assert.ok(block, 'publish-release.sh carries the latest-guard block between its markers');

function runGuard({latest = '', version, mode = 'ok'}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-guard-'));
  fs.mkdirSync(path.join(dir, 'dist'));
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'npm'), `#!/bin/sh
case "$1" in
  view)
    if [ "$VP_MODE" = "e404" ]; then echo "npm error code E404" >&2; exit 1; fi
    if [ "$VP_MODE" = "error" ]; then echo "npm error code E500" >&2; exit 1; fi
    echo "$VP_LATEST"; exit 0;;
esac
exit 1
`, {mode: 0o755});
  const result = spawnSync('bash', ['-c', block[1]], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}${path.delimiter}${process.env.PATH}`,
      NAME: '@bhedanikhilkumar-code/video-player',
      VERSION: version,
      REGISTRY: 'https://npm.pkg.github.com',
      VP_LATEST: latest,
      VP_MODE: mode,
    },
  });
  fs.rmSync(dir, {recursive: true, force: true});
  return result;
}

// Round w13p: the behind-latest case publishes under a dist-tag of its own instead of aborting. The rule the guard exists
// for is unchanged - latest never moves backwards - but refusing outright left versions that shipped with a tag, a Release
// and no package (87.9.0), and every release run after them reported the hole.
test('publishes a version lower than the registry latest under its own dist-tag, and leaves latest alone', () => {
  const r = runGuard({latest: '35.9.0', version: '35.8.0'});
  assert.equal(r.status, 0, 'a lower version publishes rather than aborting');
  assert.match(r.stdout, /Publishing 35\.8\.0 under the dist-tag legacy-35\.8\.0/);
  assert.match(r.stdout, /latest is already 35\.9\.0/);
  assert.doesNotMatch(r.stdout + r.stderr, /--tag latest/);
});

test('publishes when the version is higher than the registry latest', () => {
  const r = runGuard({latest: '35.7.0', version: '35.8.0'});
  assert.equal(r.status, 0, 'a higher version must proceed');
  assert.equal(r.stderr, '');
});

test('compares numerically, so 35.10.0 publishes over 35.9.0', () => {
  const r = runGuard({latest: '35.9.0', version: '35.10.0'});
  assert.equal(r.status, 0, '35.10.0 is newer than 35.9.0 despite string order');
});

test('compares numerically, so 35.9.0 goes under its own tag when latest is 35.10.0', () => {
  const r = runGuard({latest: '35.10.0', version: '35.9.0'});
  assert.equal(r.status, 0, '35.9.0 is older than 35.10.0 despite string order, and it still publishes');
  assert.match(r.stdout, /legacy-35\.9\.0/);
});

test('proceeds when the registry has no latest tag yet', () => {
  const r = runGuard({version: '35.8.0', mode: 'e404'});
  assert.equal(r.status, 0, 'a missing package must not block the first publish');
});

test('an authentication or network error is never treated as a missing latest tag', () => {
  const r = runGuard({version: '35.8.0', mode: 'error'});
  assert.equal(r.status, 1, 'a non-404 error must stop the release');
  assert.match(r.stdout + r.stderr, /E500/);
});

test('a version already on the registry is left to the existing equality check, not published again', () => {
  const r = runGuard({latest: '35.8.0', version: '35.8.0'});
  assert.equal(r.status, 0, 'same version is not lower, so the guard allows the flow to continue');
});
