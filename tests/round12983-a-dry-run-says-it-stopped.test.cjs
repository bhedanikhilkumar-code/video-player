// GUARD-BUDGET: 20 s - it runs land.py's dry run against a throwaway repo and compares the repo before and after.
//
// Round 12983 (w4): a dry run says it stopped.
//
// A dry run made by editing a copy of the wrapper ran the real landing tonight, because the edit did not apply and nothing
// said so. The fix is a mode of the thing that lands. This guard holds what makes it provable: land.py --dry-run composes
// the landing, prints it, says it stopped, and leaves the repository EXACTLY as it found it - no claim, no branch, no
// commit, no row, no lock.
//
// It has to fail on the tree before the change, where --dry-run is an unknown flag and land.py exits 2 without landing
// anything but also without doing what was asked.
//
// The ACCEPT case is the one that keeps the mode useful: everything a lane checks is still printed - the branch, the base,
// the files, the tests and the prep - because a dry run that says "ok" and nothing else is a dry run nobody reads.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'dryrun-'));

function git(...args) {
  const out = spawnSync('git', args, { cwd: work, encoding: 'utf8' });
  assert.equal(out.status, 0, 'git ' + args.join(' ') + ': ' + (out.stderr || ''));
  return out.stdout;
}

git('init', '-q', '-b', 'main');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'),
  '# Round numbers\n\n| 10037 | worker 8 | 2026-12-17 | 10037 (worker 8): the mini dock |\n');
fs.writeFileSync(path.join(work, 'tests', 'probe.test.cjs'), 'process.exit(0);\n');
git('add', '-A');
git('commit', '-q', '-m', 'base');
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD').trim());

const base = git('rev-parse', 'HEAD').trim();
const ledgerBefore = fs.readFileSync(path.join(work, 'rounds', 'NUMBERS.md'), 'utf8');
const refsBefore = git('for-each-ref', '--format=%(refname) %(objectname)');

const msg = path.join(work, 'm.txt');
const title = path.join(work, 't.txt');
const body = path.join(work, 'b.txt');
fs.writeFileSync(msg, 'Round 99999 (w4): a dry run says it stopped\n\nthe body\n');
fs.writeFileSync(title, 'Round 99999 (w4): a dry run says it stopped\n');
fs.writeFileSync(body, 'the body\n');

const run = spawnSync('python3', [
  path.join(ROOT, 'scripts', 'land.py'), '--dry-run',
  '--repo-dir', work, '--branch', 'w4/round-99999', '--base', base, '--lane', 'w4',
  '--message-file', msg, '--title-file', title, '--body-file', body,
  '--files', 'rounds/NUMBERS.md', '--test', 'tests/probe.test.cjs', '--no-prep',
], { cwd: work, encoding: 'utf8', timeout: 15000 });

assert.equal(run.status, 0, 'the dry run exits 0: ' + (run.stderr || '').slice(-500) + (run.stdout || '').slice(-300));
const said = (run.stdout || '') + (run.stderr || '');
assert.match(said, /DRY RUN/, 'it says it is a dry run: ' + JSON.stringify(said.slice(-400)));
assert.match(said, /stopped here, before the claim/, 'and it says it stopped: ' + JSON.stringify(said.slice(-400)));

// the repository is exactly as it was: no claim, no branch, no commit, no row
assert.equal(git('for-each-ref', '--format=%(refname) %(objectname)'), refsBefore,
  'the dry run creates no ref - no claim, no branch, no lock');
assert.equal(git('rev-parse', 'HEAD').trim(), base, 'the dry run commits nothing');
assert.equal(fs.readFileSync(path.join(work, 'rounds', 'NUMBERS.md'), 'utf8'), ledgerBefore,
  'the dry run writes no ledger row');

// ACCEPT: everything a lane checks is still printed
assert.match(said, /w4\/round-99999/, 'it names the branch: ' + JSON.stringify(said.slice(-400)));
assert.match(said, new RegExp(base.slice(0, 8)), 'it names the base');
assert.match(said, /rounds\/NUMBERS\.md/, 'it names the files it would commit');
assert.match(said, /tests\/probe\.test\.cjs/, 'it names the tests it would run');

console.log('round 12983: the dry run prints the landing it would make, says it stopped, and leaves the repo untouched');
