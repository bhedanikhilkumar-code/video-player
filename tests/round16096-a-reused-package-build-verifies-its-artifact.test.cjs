// Round 16096 (w19): a reused package build is only reused when the artifact is exactly what it declares.
//
// scripts/ci-static.test.cjs refuses an artifact that carries a file no allowlist names. The build's reuse test read
// BUILD-INFO, saw a matching key and skipped the build, so a stray file left in dist/video-player survived every reuse and
// every round that touched a shipped file stalled on a tree that was clean in git. Two halves are held here: the build
// clears a stray when it rebuilds, and the allowlist check is not vacuous - a file added after the build is still caught.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'video-player');
const STRAY = 'zz-round' + 16096 + '-stray-probe.js';

function build() {
  execFileSync('npm', ['run', 'build:package'], { cwd: ROOT, stdio: 'pipe' });
}

function listing() {
  const out = [];
  (function walk(dir, prefix) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? prefix + '/' + entry.name : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
      else out.push(rel);
    }
  })(OUT, '');
  return out.sort();
}

function expected() {
  const info = JSON.parse(fs.readFileSync(path.join(OUT, 'BUILD-INFO.json'), 'utf8'));
  return [...(info.files || []), ...(info.maps || []), 'BUILD-INFO.json', 'README.md', 'package.json'].sort();
}

test('a stray left in the artifact does not survive the next build', () => {
  build();
  assert.deepEqual(listing(), expected(), 'premise: the artifact on this tree is exactly the allowlisted one');
  fs.writeFileSync(path.join(OUT, STRAY), 'not shipped\n');
  assert.ok(listing().includes(STRAY), 'premise: the stray is really in the artifact');
  build();
  assert.ok(!fs.existsSync(path.join(OUT, STRAY)),
    'the build cleared the stray instead of reusing an artifact that carries it');
  assert.deepEqual(listing(), expected(), 'and the artifact is again exactly what BUILD-INFO declares');
});

test('the allowlist check still catches a file the build did not put there', () => {
  build();
  fs.writeFileSync(path.join(OUT, STRAY), 'not shipped\n');
  try {
    assert.notDeepEqual(listing(), expected(),
      'a file added after the build is a file no allowlist names, so the comparison has teeth');
  } finally {
    fs.rmSync(path.join(OUT, STRAY), { force: true });
  }
});
