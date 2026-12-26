#!/usr/bin/env node
// Round 14369 (lane queue): a rename has two sides, and the gate's commit listing has to keep both.
//
// The gate builds the set of files a landing's commit carries from `git show --name-only <commit>` and compares it with
// the set of files the worktree changed. Git collapses a rename into a single path in that listing, so a round that
// retires a bundle - the old name deleted, the new name written - leaves the removed path in the worktree set and out
// of the commit set, and the gate refuses the landing with "the worktree has changes the commit does not contain:
// app-1.<old>.js". Both listings are asked for `--no-renames` now, and this guard holds that and shows why it matters.
//
// Red on the base: the commit listing has no `--no-renames`. Proved able to fail: with the flag removed from one
// listing only, the guard goes red again on the same assertion.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const gate = fs.readFileSync(path.join(root, 'scripts', 'prepush-check.sh'), 'utf8');

const lineWith = (needle, other) => {
  const hit = gate.split('\n').filter((l) => l.includes(needle) && (!other || l.includes(other)));
  assert.equal(hit.length, 1, 'the gate has one line that ' + needle + (other ? ' and ' + other : '') + ': ' + hit.length);
  return hit[0];
};

// 1. the commit listing keeps both sides of a rename.
const commitLine = lineWith('git show', '$COMMIT');
assert.match(commitLine, /--no-renames/, 'the commit listing asks for both sides of a rename: ' + commitLine.trim());

// 2. so does the worktree diff it is compared with.
const worktreeLine = lineWith('git ls-files --others --exclude-standard', 'git diff');
assert.match(worktreeLine, /--no-renames/, 'the worktree diff asks for both sides of a rename: ' + worktreeLine.trim());

// 3. and that is what the flag buys: on a real rename the plain listing drops the removed path, and the two sets the
//    gate compares then disagree.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-rename-'));
const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
const paths = (out) => out.split('\n').map((s) => s.trim()).filter(Boolean).sort();

try {
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'app-1.aaaaaaaaaa.js'), 'console.log("the bundle this round retires");\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD').trim();

  // the landing's shape: the old name is gone from the worktree, the new name is there
  fs.renameSync(path.join(dir, 'app-1.aaaaaaaaaa.js'), path.join(dir, 'app-1.bbbbbbbbbb.js'));
  fs.appendFileSync(path.join(dir, 'app-1.bbbbbbbbbb.js'), '// the round\'s change\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'round: retire the old bundle');
  const commit = git('rev-parse', 'HEAD').trim();

  // the worktree the gate reads: on the base, with the prep's removal and its new file
  git('reset', '--hard', '-q', base);
  fs.unlinkSync(path.join(dir, 'app-1.aaaaaaaaaa.js'));
  fs.writeFileSync(path.join(dir, 'app-1.bbbbbbbbbb.js'), 'console.log("the bundle this round retires");\n// the round\'s change\n');

  const plain = paths(git('show', '--name-only', '--format=', commit));
  const kept = paths(git('show', '--no-renames', '--name-only', '--format=', commit));
  const worktree = paths(git('diff', '--no-renames', '--name-only', 'HEAD'));
  const untracked = paths(git('ls-files', '--others', '--exclude-standard'));

  assert.deepEqual(plain, ['app-1.bbbbbbbbbb.js'],
    'git collapses the rename to the new name when the listing does not ask for both sides: ' + JSON.stringify(plain));
  assert.deepEqual(kept, ['app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js'],
    'with --no-renames the commit carries the path it removed as well: ' + JSON.stringify(kept));

  const uncommitted = [...new Set([...worktree, ...untracked])].sort();
  assert.deepEqual(uncommitted, ['app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js'],
    'the worktree set is the removed path plus the file the prep wrote: ' + JSON.stringify(uncommitted));

  const missingPlain = uncommitted.filter((f) => !plain.includes(f));
  assert.deepEqual(missingPlain, ['app-1.aaaaaaaaaa.js'],
    'which is the refusal the plain listing produces: ' + JSON.stringify(missingPlain));
  const missingKept = uncommitted.filter((f) => !kept.includes(f));
  assert.deepEqual(missingKept, [], 'and with --no-renames nothing is missing: ' + JSON.stringify(missingKept));
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log('OK - a retired bundle keeps both sides in the commit listing, so the worktree and the commit agree');
