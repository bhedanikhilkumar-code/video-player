// Round 15203 (w22): a landing's patch module is scratch, not source, and a new one does not go in the tree.
//
// Measured on origin/main, 2026-12-28: 1,210 committed scripts/patch-*.py, 973.9 MB together - 32 of them 2 MB or
// bigger, the largest 4.44 MB - while the working tree is 1.1 GB and .git is 614 MB. Every lane clones that, and no
// round reads another round's module again. So this asks three things: the ignore rule exists, an ignored module
// survives the `git clean` a prep runs, and land.py refuses a NEW module inside the tree that nothing ignores.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', ...opts });

// 1. the rule: a module name that is ignored, so `git clean -fdq` leaves it alone
const ignored = run('git', ['check-ignore', '-q', 'patch-module-424242.py'], { cwd: root });
assert.equal(ignored.status, 0, '.gitignore covers patch-module-*.py, so a module written under that name is not swept');
const trackedOld = run('git', ['check-ignore', '-q', 'scripts/patch-14990.py'], { cwd: root });
assert.notEqual(trackedOld.status, 0, 'the modules already committed are not suddenly ignored - they stay as they are');

// 2. the behaviour it promises: git clean removes the stray, keeps the ignored module
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-module-'));
try {
  assert.equal(run('git', ['init', '-q'], { cwd: tmp }).status, 0);
  fs.copyFileSync(path.join(root, '.gitignore'), path.join(tmp, '.gitignore'));
  fs.writeFileSync(path.join(tmp, 'patch-module-424242.py'), 'MODULE = 1\n');
  fs.writeFileSync(path.join(tmp, 'a-stray.py'), 'STRAY = 1\n');
  const clean = run('git', ['clean', '-fdq'], { cwd: tmp });
  assert.equal(clean.status, 0, 'git clean runs: ' + (clean.stderr || ''));
  assert.ok(fs.existsSync(path.join(tmp, 'patch-module-424242.py')), 'the ignored module survives the clean a prep runs');
  assert.ok(!fs.existsSync(path.join(tmp, 'a-stray.py')), 'and an unignored stray does not, which is the point of the rule');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// 3. land.py refuses a new module inside the tree, and lets an ignored one through to its next check
const msg = path.join(os.tmpdir(), 'vp-module-msg.txt');
fs.writeFileSync(msg, 'Round 424242: a probe\n');
const inTree = path.join(root, 'scripts', 'patch-424242-probe.py');
fs.writeFileSync(inTree, 'MODULE = 1\n');
try {
  const refused = run('python3', ['scripts/land.py', '--lane', 'w22', '--branch', 'w22/probe', '--base', 'HEAD',
    '--files', 'index.html', '--patch', 'scripts/patch-424242-probe.py', '--message-file', msg], { cwd: root });
  assert.equal(refused.status, 2, 'a new module inside the tree is refused: ' + (refused.stdout || '') + (refused.stderr || ''));
  assert.match((refused.stdout || '') + (refused.stderr || ''), /is inside the tree and is not gitignored/,
    'and the refusal says why: ' + (refused.stdout || ''));
} finally {
  fs.rmSync(inTree, { force: true });
}
const ignoredPath = path.join(root, 'patch-module-424242-probe.py');
fs.writeFileSync(ignoredPath, 'MODULE = 1\n');
try {
  const allowed = run('python3', ['scripts/land.py', '--lane', 'w22', '--branch', 'w22/probe', '--base', 'HEAD',
    '--files', 'index.html', '--patch', 'patch-module-424242-probe.py', '--message-file', msg], { cwd: root });
  const text = (allowed.stdout || '') + (allowed.stderr || '');
  assert.ok(!/is inside the tree and is not gitignored/.test(text), 'an ignored module is not refused by this rule: ' + text);
} finally {
  fs.rmSync(ignoredPath, { force: true });
  fs.rmSync(msg, { force: true });
}
console.log('PASS a new patch module does not go in the tree: ignored modules survive a clean, unignored ones are refused');
