// Round 13210 (w12): the tagger is land.py, and no lane box carries a signing key, so the tag a landing publishes is
// annotated and unsigned. release-version.mjs used to refuse anything that was not Verified, which would have made every
// landing's release red. The rule now: a signed tag is still accepted, and an unsigned one is accepted ONLY when the commit
// it points at is Verified - which the landing proves before it cuts the tag. This guard drives the real script in a real
// temporary repository with a stand-in `gh`, so what it pins is the script's own decision and not a description of it.
// GUARD-BUDGET: 60 s - three git repos, three tag shapes and one unverified commit, all local.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const script = path.join(root, 'scripts', 'release-version.mjs');

function repo(version) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relver-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version }, null, 2) + '\n');
  git('add', 'package.json');
  git('commit', '-qm', 'the round');
  return { dir, git };
}

function fakeGh(tagVerified, commitVerified, tagPointsAt) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'relver-gh-'));
  const tagJson = path.join(bin, 'tag.json');
  const commitJson = path.join(bin, 'commit.json');
  fs.writeFileSync(tagJson, JSON.stringify({ object: { sha: tagPointsAt }, verification: { verified: tagVerified } }));
  fs.writeFileSync(commitJson, JSON.stringify({ commit: { verification: { verified: commitVerified } } }));
  fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh
case "$2" in
  */git/tags/*) cat ${JSON.stringify(tagJson)} ;;
  */commits/*) cat ${JSON.stringify(commitJson)} ;;
  *) echo '{}' ;;
esac
`);
  fs.chmodSync(path.join(bin, 'gh'), 0o755);
  return bin;
}

function run(dir, tag, bin) {
  const out = spawnSync('node', [script, tag], {
    cwd: dir, encoding: 'utf8',
    env: Object.assign({}, process.env, { PATH: bin + ':' + process.env.PATH, GITHUB_REPOSITORY: 'o/r' }),
  });
  return { code: out.status, out: (out.stdout || '') + (out.stderr || '') };
}

// 1. an unsigned tag on a Verified commit is accepted - the shape every landing now produces
{
  const { dir, git } = repo('44.5.0');
  git('tag', '-a', 'v44.5', '-m', 'the round');
  const head = git('rev-parse', 'HEAD').trim();
  const r = run(dir, 'v44.5', fakeGh(false, true, head));
  assert.equal(r.code, 0, 'an unsigned tag on a Verified commit passes (' + r.out.slice(0, 300) + ')');
  assert.match(r.out, /"version":"44\.5\.0"/, 'and the version it reports is the package version');
}

// 2. the same tag on an unverified commit is refused, which is the half that keeps the relaxation honest
{
  const { dir, git } = repo('44.5.0');
  git('tag', '-a', 'v44.5', '-m', 'the round');
  const head = git('rev-parse', 'HEAD').trim();
  const r = run(dir, 'v44.5', fakeGh(false, false, head));
  assert.notEqual(r.code, 0, 'an unsigned tag on an unverified commit is refused (' + r.out.slice(0, 200) + ')');
  assert.match(r.out, /Verified commit/, 'and the refusal says why (' + r.out.slice(0, 200) + ')');
}

// 3. a signed (Verified) tag is still accepted without asking about the commit, and a tag pointing elsewhere is still refused
{
  const { dir, git } = repo('44.5.0');
  git('tag', '-a', 'v44.5', '-m', 'the round');
  const head = git('rev-parse', 'HEAD').trim();
  const signed = run(dir, 'v44.5', fakeGh(true, false, head));
  assert.equal(signed.code, 0, 'a Verified tag passes on its own (' + signed.out.slice(0, 200) + ')');
  const elsewhere = run(dir, 'v44.5', fakeGh(true, true, '0'.repeat(40)));
  assert.notEqual(elsewhere.code, 0, 'a tag pointing at another commit is refused (' + elsewhere.out.slice(0, 200) + ')');
}

// 4. a package that does not carry the tag's version is refused, which is the check that was already there
{
  const { dir, git } = repo('44.4.0');
  git('tag', '-a', 'v44.5', '-m', 'the round');
  const head = git('rev-parse', 'HEAD').trim();
  const r = run(dir, 'v44.5', fakeGh(true, true, head));
  assert.notEqual(r.code, 0, 'a tag whose version the package does not carry is refused (' + r.out.slice(0, 200) + ')');
}

console.log('PASS an unsigned tag is accepted only on a Verified commit, and a signed one on its own');
