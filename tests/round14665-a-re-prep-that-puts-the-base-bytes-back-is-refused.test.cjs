// Round 14665 (w13): a re-prep that puts the base's bytes back must stop the landing, not be noted in a line.
//
// w12's 14659 landed hollow exactly this way: the patch carried the docs bytes, the prep only CHECKED the file, land.py ran
// that prep again on the base inside the lock, the base's bytes came back, and the commit carried a file the round never
// changed. The landing printed "the re-applied tree does not carry the bytes the gate proved (docs/guard-health.md)" and
// merged anyway. The check below is the one that sentence needed: a named file holding the base's own bytes, after the prep
// and the patch have both run, is a change that did not arrive.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repo = path.resolve(__dirname, '..');
const landSrc = path.join(repo, 'scripts', 'land.py');

assert.ok(fs.existsSync(landSrc), 'scripts/land.py is in the tree');
const source = fs.readFileSync(landSrc, 'utf8');

// 1. the sentence a person sees when the round would land hollow, and the comparison behind it
assert.ok(source.includes('def named_files_back_at_base('),
  'land.py compares each named file with the bytes its base carries');
assert.ok(source.includes("carries the base\\'s own bytes for"),
  'a re-prep that puts the base bytes back says so in the abort, naming the file');

// 2. and it answers about the tree it is given: a temp repo with one file, first at the base's bytes, then changed
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round14665-'));
try {
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.mkdirSync(path.join(dir, 'docs'));
  fs.copyFileSync(landSrc, path.join(dir, 'scripts', 'land.py'));
  fs.writeFileSync(path.join(dir, 'docs', 'guard-health.md'), 'the base copy\n');
  const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
  git('init', '-q');
  git('-c', 'user.email=a@b', '-c', 'user.name=a', 'add', '-A');
  git('-c', 'user.email=a@b', '-c', 'user.name=a', 'commit', '-q', '-m', 'base');

  const ask = () => execFileSync('python3', ['-c',
    'import sys; sys.path.insert(0, "scripts"); import land; '
    + 'print(",".join(land.named_files_back_at_base(".", "HEAD", ["docs/guard-health.md"])))',
  ], { cwd: dir, encoding: 'utf8' }).trim();

  assert.equal(ask(), 'docs/guard-health.md',
    'a file the round names that still holds the base bytes is reported');

  fs.writeFileSync(path.join(dir, 'docs', 'guard-health.md'), 'the round wrote this\n');
  assert.equal(ask(), '', 'once the round has written the file, nothing is reported');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log('round14665: a re-prep that puts the base bytes back is refused, and a written file passes');
