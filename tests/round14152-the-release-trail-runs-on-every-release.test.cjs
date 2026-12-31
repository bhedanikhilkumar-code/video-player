#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 14152 (w22): the release trail is checked by the release itself, and --ask is the promise the script's own docstring
// made and did not keep.
//
// 14144 landed the check with two columns that read "not asked" on every run, because the code set the lookups to None unless a
// file handed them in - so the one question the check exists for could never be answered where it matters, in CI. This drives
// --ask against fake gh and npm binaries, and drives the workflow file that now calls it after the publish.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const CHECK = path.join(ROOT, 'scripts', 'check-release-trail.py');
const WORKFLOW = path.join(ROOT, '.github', 'workflows', 'package-release.yml');

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trail-wired-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@scope/x', version: '1.0.0' }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
    ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |',
     '| 100 | w1 | 2026-12-25 | first |', '| 101 | w1 | 2026-12-25 | second |'].join('\n') + '\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  for (const [n, tag] of [[100, 'v80.5'], [101, 'v80.6']]) {
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- ' + n + ' -->\n');
    git('add', '-A');
    git('commit', '-qm', 'Round ' + n + ': change ' + n);
    git('tag', tag);
  }
  return dir;
}

// Fake gh and npm, so --ask is driven without a network or a token.
function bin(answers) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trail-bin-'));
  fs.writeFileSync(path.join(dir, 'gh'), '#!/bin/sh\necho "$FAKE_RELEASES"\n', { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'npm'),
    '#!/bin/sh\ncase "$FAKE_NPM" in\n  present) echo "${2#*@}" | cut -d@ -f2; exit 0;;\n  absent) echo "npm error code E404" >&2; exit 1;;\n  *) echo "npm error code E403 Forbidden" >&2; exit 1;;\nesac\n',
    { mode: 0o755 });
  return { dir, env: answers };
}

function run(answers) {
  const dir = fixture();
  const b = bin(answers);
  const out = spawnSync('python3', [CHECK, '--count', '5', '--repo', dir, '--ask', '--github-repo', 'owner/name'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: b.dir + ':' + process.env.PATH,
           VP_GH_BIN: path.join(b.dir, 'gh'), VP_NPM_BIN: path.join(b.dir, 'npm'), ...answers },
  });
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(b.dir, { recursive: true, force: true });
  return { code: out.status, out: (out.stdout || '') + (out.stderr || '') };
}

test('the release workflow checks the trail, after the publish', () => {
  const yml = fs.readFileSync(WORKFLOW, 'utf8');
  const at = yml.indexOf('check-release-trail.py --count');
  assert.ok(at > 0, 'package-release.yml does not run check-release-trail.py');
  assert.ok(at > yml.indexOf('publish-release.sh'),
    'the trail check runs before the publish step, so a broken trail blocks a release that is already built');
  assert.match(yml.slice(at, at + 200), /--ask/, 'the workflow runs the check without --ask, so two columns read "not asked"');
});

test('--ask reads the releases GitHub holds, and a tag with none is named', () => {
  const r = run({ FAKE_RELEASES: JSON.stringify([{ tagName: 'v80.6' }]), FAKE_NPM: 'present' });
  assert.equal(r.code, 1, 'a tagged round with no release did not fail the check:\n' + r.out);
  assert.match(r.out, /round 100 is tagged v80\.5 and that tag has no release/, 'the round with no release is not named:\n' + r.out);
  assert.match(r.out, /v80\.6\s+yes/, 'the release list was not read: the released tag is not marked yes:\n' + r.out);
});

test('--ask asks the registry, and a version it does not hold is a hole', () => {
  const r = run({ FAKE_RELEASES: JSON.stringify([{ tagName: 'v80.5' }, { tagName: 'v80.6' }]), FAKE_NPM: 'absent' });
  assert.equal(r.code, 1, 'a version the registry does not hold did not fail the check:\n' + r.out);
  assert.match(r.out, /the registry does not hold that version/, 'the registry hole is not named:\n' + r.out);
});

test('a registry question the token cannot answer is unknown, not a hole', () => {
  const r = run({ FAKE_RELEASES: JSON.stringify([{ tagName: 'v80.5' }, { tagName: 'v80.6' }]), FAKE_NPM: 'forbidden' });
  assert.equal(r.code, 0, 'a refused registry read was counted as a hole:\n' + r.out);
  assert.match(r.out, /registry unknown/, 'the refusal is not reported as unknown:\n' + r.out);
});

test('a whole trail passes with no hole and says how many rounds it checked', () => {
  const r = run({ FAKE_RELEASES: JSON.stringify([{ tagName: 'v80.5' }, { tagName: 'v80.6' }]), FAKE_NPM: 'present' });
  assert.equal(r.code, 0, 'a whole trail did not pass:\n' + r.out);
  assert.match(r.out, /the last 2 app round\(s\) each have a tag, a release and a package/, 'the pass line does not name the rounds checked:\n' + r.out);
});
