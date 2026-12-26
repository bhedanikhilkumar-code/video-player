// Round 14144 (w22): every app round that landed has a tag, a release and a package - and the ones that do not are named.
//
// The rule is old and nothing enforced it: the audit that found round 13940 took a tag list, a release list and a person.
// This drives the check that replaces the audit, offline, against a fixture repository whose rounds are known.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = path.join(ROOT, 'scripts', 'check-release-trail.py');

function repo(rounds) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-trail-'));
  const run = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  run(['init', '-q']);
  run(['config', 'user.email', 'guard@example.invalid']);
  run(['config', 'user.name', 'guard']);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0' }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  fs.mkdirSync(path.join(dir, 'rounds'));
  const rows = ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |'];
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), rows.join('\n') + '\n');
  run(['add', '-A']);
  run(['commit', '-qm', 'base']);
  for (const r of rounds) {
    const file = r.app ? 'index.html' : 'docs.md';
    if (r.app) {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      pkg.version = '1.0.' + r.n;
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
    }
    fs.writeFileSync(path.join(dir, file), 'change ' + r.n + '\n');
    fs.appendFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), '| ' + r.n + ' | w1 | 2026-12-25 | Round ' + r.n + ' (w1): x |\n');
    run(['add', '-A']);
    run(['commit', '-qm', 'Round ' + r.n + ' (w1): x']);
    if (r.tag) run(['tag', '-a', r.tag, '-m', 'release']);
  }
  return dir;
}

function check(dir, releases) {
  const rel = path.join(dir, 'releases.json');
  fs.writeFileSync(rel, JSON.stringify(releases, null, 2));
  const r = spawnSync('python3', [CHECK, '--count', '20', '--releases-json', rel], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

test('every app round with a tag and a release passes', () => {
  const dir = repo([{ n: 9001, app: true, tag: 'v99.1' }, { n: 9002, app: true, tag: 'v99.2' }]);
  const r = check(dir, [{ tag_name: 'v99.1' }, { tag_name: 'v99.2' }]);
  assert.equal(r.code, 0, 'the trail is whole: ' + r.out);
  assert.match(r.out, /the last 2 app round\(s\) each have a tag, a release and a package/, 'and it says how many: ' + r.out);
});

test('an app round with no tag is named', () => {
  const dir = repo([{ n: 9001, app: true, tag: 'v99.1' }, { n: 9002, app: true }]);
  const r = check(dir, [{ tag_name: 'v99.1' }]);
  assert.equal(r.code, 1, 'a round nobody released is a hole: ' + r.out);
  assert.match(r.out, /round 9002 landed as [0-9a-f]{8} and has no version tag/, 'and the round is named: ' + r.out);
  assert.match(r.out, /NO TAG/, 'and the table says which one');
});

test('a tag with no release is named', () => {
  const dir = repo([{ n: 9001, app: true, tag: 'v99.1' }]);
  const r = check(dir, []);
  assert.equal(r.code, 1, 'a tag with no release is a hole: ' + r.out);
  assert.match(r.out, /round 9001 is tagged v99\.1 and that tag has no release/, 'and the round and tag are named: ' + r.out);
});

test('a round that carries no app code is skipped, because it publishes nothing', () => {
  const dir = repo([{ n: 9001, app: false }, { n: 9002, app: true, tag: 'v99.2' }]);
  const r = check(dir, [{ tag_name: 'v99.2' }]);
  assert.equal(r.code, 0, 'a docs round needs no release: ' + r.out);
  assert.match(r.out, /the last 1 app round/, 'and only the app round is counted: ' + r.out);
});
