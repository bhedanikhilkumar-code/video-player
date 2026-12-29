// Round w13: the release-trail check does not call the round it is publishing a hole, and a fix round owes no version.
//
// The check runs inside package-release.yml, on the newest merge's own release - so the newest round has nothing published
// yet when the check starts, and every merge went red on it. v90.2's release was created at 15:25:54Z after two runs for it
// had already failed, and the same check passed locally minutes later.
//
// Everything here runs on fixtures, so the verdicts do not depend on what the real repository happens to hold today.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'check-release-trail.py');

function fixtureRepo(rounds) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-trail-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 'g@x');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0' }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
    '# Rounds\n\n| round | lane | date | title |\n| --- | --- | --- | --- |\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  for (const r of rounds) {
    fs.writeFileSync(path.join(dir, 'index.html'), 'change ' + r.n + '\n');
    if (r.version) {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      pkg.version = r.version;
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
    }
    fs.appendFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
      '| ' + r.n + ' | w1 | 2026-12-25 | Round ' + r.n + ' (w1): x |\n');
    git('add', '-A');
    git('commit', '-qm', 'Round ' + r.n + ' (w1): x');
    if (r.tag) git('tag', '-a', r.tag, '-m', 'release');
  }
  return dir;
}

function check(dir, releases, extra) {
  const rel = path.join(dir, 'releases.json');
  fs.writeFileSync(rel, JSON.stringify(releases));
  const r = spawnSync('python3', [SCRIPT, '--count', '20', '--releases-json', rel].concat(extra || []),
    { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// The workflow's own situation: two app rounds cut versions, the newest one's release is still being created.
const dir = fixtureRepo([{ n: 9201, version: '99.1.0', tag: 'v99.1' }, { n: 9202, version: '99.2.0', tag: 'v99.2' }]);
const older = [{ tag_name: 'v99.1' }];

const hole = check(dir, older, ['--skip-newest', '0']);
assert.strictEqual(hole.code, 1, 'the newest round with no release IS a hole when nothing skips it:\n' + hole.out);
assert.match(hole.out, /NO RELEASE/, 'and the hole is named:\n' + hole.out);

const skipped = check(dir, older, ['--skip-newest', '1']);
assert.strictEqual(skipped.code, 0, 'a run on the newest round\'s own release does not call it a hole:\n' + skipped.out);
assert.match(skipped.out, /just landed, not counted/, 'and says the round was left out:\n' + skipped.out);
assert.doesNotMatch(skipped.out, /NO RELEASE/, 'no hole is reported for it:\n' + skipped.out);

// A fix-only app round - app code, no package.json - ships no new function, so its missing tag is expected, not a hole.
// A round that does cut a version still owes one.
const fixDir = fixtureRepo([{ n: 9301 }, { n: 9302, version: '99.2.0' }]);
const fixRun = check(fixDir, []);
assert.match(fixRun.out, /fix round, no version expected/, 'a fix-only app round is not a hole:\n' + fixRun.out);
assert.match(fixRun.out, /NO TAG/, 'while a round that cuts a version and has no tag still is:\n' + fixRun.out);
assert.strictEqual(fixRun.code, 1, 'and that one still fails the check:\n' + fixRun.out);

console.log('PASS the trail check leaves the just-landed round out of the count, and a fix round owes no version');
