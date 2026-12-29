#!/usr/bin/env node
// Round 13328 (downloader lane). A stack lands two or three rounds as separate commits under one gate and one merge, which is the
// only lever that takes rounds out of the landing lock - and it was unusable for nearly every lane, because a stack's rounds are
// cumulative and land.py refuses a round-2 prep that resets the tree. Almost every prep in the repo resets.
//
// scripts/prep-tree.sh is the convention that lifts that: vp_prep_begin resets when the round lands alone and leaves the tree
// alone above round 1 of a stack, and vp_prep_end regenerates the module against the tree the round produced. This guard holds
// the four things that make it safe - the helper's two modes, two commits built through it where the lower one stands when the
// upper one is reverted, land.py passing the mode to every prep it runs in a stack, and the refusal still catching a resetting
// round-2 prep that does not name the helper.
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const helper = path.join(root, 'scripts', 'prep-tree.sh');
const source = fs.readFileSync(helper, 'utf8');

assert.match(source, /vp_prep_begin\(\)/, 'the helper answers the base a prep applies onto');
assert.match(source, /vp_prep_end\(\)/, 'and prints the plan land.py reads');
assert.match(source, /VP_STACK_ROUND/, 'the stack mode is read from the environment land.py sets');
assert.match(source, /git reset --hard "\$BASE"/, 'alone, it still resets the way every prep did before');

const sh = (cmd, cwd, env) => execFileSync('sh', ['-c', cmd], { cwd, encoding: 'utf8', env: { ...process.env, ...(env || {}) } }).trim();
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const scratch = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-stack-'));
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 'guard@example.invalid');
  git(dir, 'config', 'user.name', 'guard');
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.copyFileSync(helper, path.join(dir, 'scripts', 'prep-tree.sh'));
  fs.writeFileSync(path.join(dir, 'one.txt'), 'round one\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'round one');
  return dir;
};

// 1. Round 2 of a stack: the tree it was given survives, and the base it answers is that tree.
{
  const dir = scratch();
  fs.writeFileSync(path.join(dir, 'two.txt'), 'round two\n');
  const head = git(dir, 'rev-parse', 'HEAD');
  const answered = sh('. scripts/prep-tree.sh; vp_prep_begin', dir, { VP_STACK: '1', VP_STACK_ROUND: '2' });
  assert.equal(answered, head, 'round 2 answers with the tree it was given, not a new base: ' + answered);
  assert.equal(fs.readFileSync(path.join(dir, 'two.txt'), 'utf8'), 'round two\n', 'and does not wipe the round below it');
}

// 2. Two commits built through the helper: the lower one stands when the upper one is reverted.
{
  const dir = scratch();
  fs.writeFileSync(path.join(dir, 'two.txt'), 'round two\n');
  sh('. scripts/prep-tree.sh; vp_prep_begin >/dev/null', dir, { VP_STACK: '1', VP_STACK_ROUND: '2' });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'round two');
  git(dir, 'revert', '--no-edit', 'HEAD');
  assert.equal(fs.readFileSync(path.join(dir, 'one.txt'), 'utf8'), 'round one\n', 'round one still stands after round two is reverted');
  assert.ok(!fs.existsSync(path.join(dir, 'two.txt')), 'and round two is gone, so the two commits were independent');
  assert.equal(git(dir, 'status', '--porcelain'), '', 'with a clean tree, so nothing was left half-applied');
}

// 3. land.py hands the mode to every prep it runs in a stack, and lifts its refusal only for the helper.
const land = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(land, /VP_STACK='1', VP_STACK_ROUND=str\(n\)/, 'the landing sets the mode for each round');
assert.match(land, /helper = 'prep-tree\.sh' in cmd/, 'and recognises the helper by name');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-stackjson-'));
const roundFile = (n, prep) => {
  const p = path.join(tmp, `r${n}.json`);
  fs.writeFileSync(p, JSON.stringify({
    message_file: path.join(root, 'tests', 'fixture-msg.txt'), title_file: path.join(root, 'tests', 'fixture-title.txt'),
    body_file: path.join(root, 'tests', 'fixture-body.txt'), files: ['README.md'], prep,
  }));
  return p;
};
fs.writeFileSync(path.join(root, 'tests', 'fixture-msg.txt'), 'Round 13328: fixture\n');
fs.writeFileSync(path.join(root, 'tests', 'fixture-title.txt'), 'Round 13328 (downloader lane): fixture\n');
fs.writeFileSync(path.join(root, 'tests', 'fixture-body.txt'), 'fixture\n');
const head = git(root, 'rev-parse', 'HEAD');
const resetting = spawnSync('python3', ['scripts/land.py', '--stack', '--lane', 'downloader', '--branch', 'x', '--base', head,
  '--round', roundFile(1, 'sh ./nothing.sh'), '--round', roundFile(2, 'git reset --hard origin/main')],
  { cwd: root, encoding: 'utf8', timeout: 60000, env: { ...process.env, VP_LAND_REEXEC: '1' } });
const said = (resetting.stdout || '') + (resetting.stderr || '');
assert.equal(resetting.status, 2, 'a round-2 prep that resets is refused before anything is committed: ' + said.slice(0, 300));
assert.match(said, /resets the tree/, 'and the refusal names the reason: ' + said.slice(0, 300));

const declaring = spawnSync('python3', ['scripts/land.py', '--stack', '--lane', 'downloader', '--branch', 'x', '--base', head,
  '--round', roundFile(1, 'sh ./nothing.sh'), '--round', roundFile(2, '. scripts/prep-tree.sh; git reset --hard origin/main')],
  { cwd: root, encoding: 'utf8', timeout: 60000, env: { ...process.env, VP_LAND_REEXEC: '1' } });
const declaringSaid = (declaring.stdout || '') + (declaring.stderr || '');
assert.ok(!/resets the tree/.test(declaringSaid), 'and a prep that names the helper is not refused for resetting: ' + declaringSaid.slice(0, 300));

for (const f of ['fixture-msg.txt', 'fixture-title.txt', 'fixture-body.txt']) fs.unlinkSync(path.join(root, 'tests', f));
console.log('round13328: a prep runs in a stack without resetting, two commits stand alone when the upper one is reverted, and a resetting prep is still refused');
