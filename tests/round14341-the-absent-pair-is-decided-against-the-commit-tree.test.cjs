// Round (lane w27), from main and w12: a round that retires an old bundle declares the pair
//     WHOLEFILE_7 = "app-1.ea53202361.js <base sha> absent"
// and the gate still answered "unauthored removal in app-1.ea53202361.js" for every line of it.
//
// The pair's deletion test was `[ ! -e "$f" ]` - the WORKING TREE. But a landing commits through --delete, and the
// commit is the thing that carries the deletion: land.py builds it remotely, so the local worktree keeps the old file
// after the prep that removed it. The gate then saw the path in the changed set (from `git diff --base...HEAD`, the
// commit side), found the file still on disk, skipped the absent branch, and audited the commit's deletion line by line
// - a removal no module can author, because the module said "absent". The person is told their removal is unauthored
// while the declaration they wrote is never mentioned.
//
// The decision belongs to the tree the landing produces: with --commit the commit decides, without it the worktree does.
// This guard is the case itself, on a throwaway repository - the base carries the file, the commit deletes it, and the
// worktree still holds it.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'prepush-check.sh');
const EXPECT_EMAIL = '226649017+bhedanikhilkumar-code@users.noreply.github.com';
const GIT_ENV = Object.assign({}, process.env, {
  GIT_AUTHOR_NAME: 'absent-pair test', GIT_AUTHOR_EMAIL: EXPECT_EMAIL,
  GIT_COMMITTER_NAME: 'absent-pair test', GIT_COMMITTER_EMAIL: EXPECT_EMAIL
});
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', env: GIT_ENV });
const GATE_ENV = Object.assign({}, process.env, {
  GIT_AUTHOR_EMAIL: EXPECT_EMAIL, GIT_COMMITTER_EMAIL: EXPECT_EMAIL,
  GIT_AUTHOR_NAME: 'absent-pair test', GIT_COMMITTER_NAME: 'absent-pair test',
});
const gate = (args, cwd) => spawnSync('sh', [SCRIPT].concat(args), { cwd, encoding: 'utf8', env: GATE_ENV });

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'absent-pair-'));
const origin = path.join(root, 'origin.git');
const work = path.join(root, 'work');
fs.mkdirSync(origin);
fs.mkdirSync(work);
git(['init', '--bare', '-q', origin], root);
git(['init', '-q'], work);
git(['config', 'user.email', EXPECT_EMAIL], work);
git(['config', 'user.name', 'absent-pair test'], work);
git(['remote', 'add', 'origin', origin], work);

const OLD = path.join(work, 'old-card.js');
const KEEP = path.join(work, 'tests', 'a.test.cjs');
const HTML = path.join(work, 'index.html');
fs.mkdirSync(path.join(work, 'tests'));
fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
// the real bundle-name rule: the fixture carries it rather than a stub, so the gate reaches the pair decision the way a
// lane's tree does instead of stopping on a rule this case is not about.
fs.copyFileSync(path.join(__dirname, '..', 'scripts', 'check-bundles.sh'), path.join(work, 'scripts', 'check-bundles.sh'));
const OLD_BODY = 'console.log("the bundle this round retires");\n';
fs.writeFileSync(OLD, OLD_BODY);
fs.writeFileSync(KEEP, '// a test\nconst a = 1;\nassert.equal(a, 1);\n');
fs.writeFileSync(HTML, '<title>HD Video Player</title>\n<p>a line of app</p>\n');
git(['add', '-A'], work);
git(['commit', '-q', '-m', 'fixture'], work);
git(['branch', '-M', 'main'], work);
git(['push', '-q', '-u', 'origin', 'main'], work);
const BASE = git(['rev-parse', 'origin/main'], work).trim();
const OLD_SHA = crypto.createHash('sha256').update(OLD_BODY).digest('hex');
const pair = () => 'WHOLEFILE_7 = "old-card.js ' + OLD_SHA + ' absent"\n';
const rows = [];

try {
  // 1. the shape w12 is in: the commit deletes the old bundle, the module declares the pair, the worktree still has the
  //    file. That is not a mistake the lane has to fix - it is what a landing through --delete looks like.
  const mod = path.join(root, 'patch1.py');
  fs.writeFileSync(mod, pair());
  fs.unlinkSync(OLD);
  git(['add', '-A'], work);
  git(['commit', '-q', '-m', 'the round that retires the old bundle'], work);
  const COMMIT = git(['rev-parse', 'HEAD'], work).trim();
  git(['checkout', BASE, '--', 'old-card.js'], work); // land.py's own state: committed remotely, still on disk
  assert.ok(fs.existsSync(OLD), 'the fixture is the shape it claims: the commit deletes the file and the worktree keeps it');
  assert.notEqual(spawnSync('git', ['cat-file', '-e', COMMIT + ':old-card.js'], { cwd: work }).status, 0,
    'and the commit really does not carry it');
  let r = gate(['--repo', work, '--base', BASE, '--commit', COMMIT, mod], root);
  assert.equal(r.status, 0, 'a deletion the commit carries is authorised by its pair, wholesale: ' + r.stdout + r.stderr);
  assert.match(r.stdout, /old-card\.js is authorised by hash for its removal: wholesale/,
    'and the gate says so in its own words');
  assert.match(r.stdout, /the commit \S+ does not carry it/, 'naming the tree that decided it, because that is the question');
  assert.doesNotMatch(r.stderr, /unauthored removal/, 'and it does not accuse the round of a line it declared absent');
  rows.push('the commit deletes it and the worktree keeps it: exit 0, "authorised by hash for its removal: wholesale", the commit named');

  // 2. the local run w10's lane makes: no --commit, the pair says absent, and the file is still on disk. A declaration
  //    is not a deletion, so the removed lines are audited - and the gate now says which tree still carries the file
  //    instead of accusing the module of lines it never carried. Before this round it said nothing about the pair at all.
  git(['reset', '-q', '--hard', BASE], work);
  const KEEP_SHA = crypto.createHash('sha256').update(fs.readFileSync(KEEP)).digest('hex');
  fs.writeFileSync(mod, 'WHOLEFILE_8 = "tests/a.test.cjs ' + KEEP_SHA + ' absent"\n');
  fs.writeFileSync(KEEP, '// a test, revised\nconst a = 1;\nassert.equal(a, 1);\n');
  r = gate(['--repo', work, '--base', BASE, mod], root);
  assert.equal(r.status, 1, 'a pair that says absent over a file still on disk is refused: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /the patch declares it absent, but the working tree still has it/,
    'and the refusal names the tree that still carries it, so the lane knows the declaration was not what failed');
  assert.doesNotMatch(r.stderr, /is authorised by hash for its removal/, 'nothing was authorised by the pair');
  rows.push('no --commit, pair says absent, file still on disk: exit 1, "the patch declares it absent, but the working tree still has it"');

  // 3. and the same shape with the commit side: the commit deletes it, the worktree keeps it, and the pair is right -
  //    that is case 1 above, which is the reason this round exists.
  console.log('PASS the absent pair is decided against the tree the landing produces\n  ' + rows.join('\n  '));
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
