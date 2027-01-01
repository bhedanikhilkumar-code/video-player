// Round w13p (w13), from main and the v87.9 hole: the publish step refused any version below the registry's latest, because
// publishing it as `latest` would move that tag backwards. The refusal was right about `latest` and wrong about the rest -
// 87.9.0 never reached the registry at all, so a round that shipped has a tag, a Release and no package, and every release
// run since reports it as a hole. v93.4 is the same hole tonight.
//
// The block decides the dist-tag; the publish line carries it. These cases run the real block against a stubbed npm, so the
// decision is proven rather than assumed, and the publish line is read from the script.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.join(__dirname, '..');
const PUBLISH = path.join(root, 'scripts', 'publish-release.sh');
const script = fs.readFileSync(PUBLISH, 'utf8');
const block = script.match(/# latest-guard: start\n([\s\S]*?)\n\s*# latest-guard: end/);
assert.ok(block, 'publish-release.sh carries the latest-guard block between its markers');

function decide({latest = '', version, mode = 'ok'}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-disttag-'));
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
exit 0
`, {mode: 0o755});
  const r = spawnSync('bash', ['-c', block[1] + '\nprintf "DIST_TAG=%s\\n" "${DIST_TAG:-}"'], {
    cwd: dir, encoding: 'utf8',
    env: {...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`,
      NAME: '@bhedanikhilkumar-code/video-player', VERSION: version,
      REGISTRY: 'https://npm.pkg.github.com', VP_LATEST: latest, VP_MODE: mode},
  });
  fs.rmSync(dir, {recursive: true, force: true});
  const tag = (r.stdout.match(/^DIST_TAG=(.*)$/m) || [])[1] || '';
  return {status: r.status, tag, out: r.stdout + r.stderr};
}

// behind latest: its own tag, and `latest` is never touched
const behind = decide({latest: '91.5.0', version: '87.9.0'});
assert.equal(behind.status, 0, 'a version behind latest publishes instead of aborting: ' + behind.out);
assert.equal(behind.tag, 'legacy-87.9.0', 'under legacy-<version>: ' + behind.out);
assert.match(behind.out, /under the dist-tag legacy-87\.9\.0/, 'and says so where a person reads it');

const oneStep = decide({latest: '91.5.0', version: '91.4.0'});
assert.equal(oneStep.tag, 'legacy-91.4.0', 'one step behind is still behind: ' + oneStep.out);

// ahead, equal, or no latest at all: the version takes latest itself
assert.equal(decide({latest: '91.5.0', version: '91.10.0'}).tag, '', 'a version ahead takes latest itself (version sort, not string sort)');
assert.equal(decide({latest: '91.5.0', version: '91.5.0'}).tag, '', 'the version that is latest takes latest');
assert.equal(decide({latest: '', version: '87.9.0', mode: 'e404'}).tag, '', 'a registry with no latest lets the version take it');
assert.equal(decide({latest: '91.5.0', version: '100.0.0'}).tag, '', 'a major ahead takes latest');
assert.equal(decide({latest: '91.5.0', version: '87.9.0', mode: 'error'}).status, 1, 'a non-404 registry error still stops the release');

// and the publish line carries the decision, with the refusal gone
assert.match(script, /npm publish \.\/dist\/video-player --registry="\$REGISTRY" \$\{DIST_TAG:\+--tag "\$DIST_TAG"\}/,
  'the publish carries the tag the block decided');
assert.equal(/Not publishing \$VERSION: latest is already/.test(script), false,
  'the refusal that lost 87.9.0 is gone');

console.log('ok: a version behind latest publishes under legacy-<version>, and `latest` is never moved backwards');
