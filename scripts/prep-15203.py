#!/usr/bin/env python3
"""Round ROUNDNUM (w22): a landing's patch module is scratch, not source, and a new one does not go in the tree.

Measured on origin/main, 2026-12-28: 1,210 committed scripts/patch-*.py, 973.9 MB together - 32 of them 2 MB or bigger,
the largest patch-13211.py at 4.44 MB - while the working tree is 1.1 GB and .git is 614 MB. Every lane clones that, and
no round reads another round's module again: only scripts/prep-<n>.py names its own patch-<n>.py. Module size does not
slow a landing (ast.parse of the 4.44 MB module takes 0.02 s and land.py loads only the module it is handed), so the cost
is the clone, the checkout and the disk on sixteen boxes.

Three changes:
1. .gitignore covers `patch-module-*.py`, so a module written under that name survives the `git clean -fdq` a prep runs
   (git clean without -x leaves ignored files alone).
2. land.py refuses a NEW module inside the tree that nothing ignores, and says where it should go instead. A module
   already tracked keeps working - the 1,210 are history, not this round's to move.
3. The guard proves all three: the rule, that an ignored module survives a clean while an unignored stray does not, and
   that the refusal fires for an in-tree module and does not fire for an ignored one.

The 974 MB already in history stays there; removing it is a rewrite, not a round.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-new-patch-module-does-not-go-in-the-tree.test.cjs' % NUM

GITIGNORE_ADD = ('\n# A landing\'s patch module is scratch, not source: write it outside the tree, or name it here and git clean leaves it.\n'
                 'patch-module-*.py\n')

LAND_FN = '''def refuse_in_tree_module(args, root=None):
    """Round %s (w22): a patch module is scratch, not source, and a new one does not go in the tree.

    Measured on origin/main, 2026-12-28: 1,210 committed scripts/patch-*.py, 973.9 MB together - 32 of them 2 MB or
    bigger, the largest 4.44 MB - and the working tree is 1.1 GB while .git is 614 MB. Every lane clones that, and no
    round reads another round's module again: only scripts/prep-<n>.py names its own patch-<n>.py. Module size does not
    slow a landing (ast.parse of the 4.44 MB one takes 0.02 s, and land.py loads only the module it is given), so the
    cost is the clone, the checkout and the disk on sixteen boxes.

    A module already tracked keeps working - the 1,210 are history and are not this round's to move. What is refused is
    a NEW module inside the tree that is not gitignored: it goes to a path outside the repo, or under the ignored
    `patch-module-*.py` name, and either way `git clean` leaves it alone because an ignored file is not swept.
    """
    root = os.path.abspath(root or os.environ.get('VP_REPO_DIR') or os.getcwd())
    for path in list(getattr(args, 'patch', None) or []):
        if not path:
            continue
        full = os.path.abspath(path)
        try:
            inside = os.path.commonpath([full, root]) == root
        except ValueError:
            inside = False
        if not inside:
            continue
        rel = os.path.relpath(full, root)
        tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', rel], cwd=root,
                                 capture_output=True)
        if tracked.returncode == 0:
            continue
        ignored = subprocess.run(['git', 'check-ignore', '-q', rel], cwd=root, capture_output=True)
        if ignored.returncode == 0:
            continue
        stop(2, 'the patch module %%s is inside the tree and is not gitignored, so it would be committed as source. A\\n'
                'module is scratch: write it outside the repository, or name it patch-module-<round>.py so .gitignore\\n'
                'covers it and git clean leaves it alone. Nothing was committed.' %% rel)


''' % NUM

LAND_CALL = """    args = ap.parse_args()

    # Round %s (w22): before anything is claimed or locked - a module that would be committed as source is a decision to
    # make before the landing spends its window.
    if not getattr(args, 'run_guard', None):
        refuse_in_tree_module(args)
""" % NUM

GUARD_SRC = r'''// Round ROUNDNUM (w22): a landing's patch module is scratch, not source, and a new one does not go in the tree.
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
'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def settle_tree(base):
    """The tree has to be the base before the edits are applied, and a bundle an earlier attempt left behind is not
    part of it: land.py re-runs this prep, and a stray bundle makes the page name a script the tree does not carry."""
    if not base:
        return
    subprocess.check_call(['git', 'reset', '--hard', '-q', base])
    html = subprocess.check_output(['git', 'show', '%s:index.html' % base]).decode()
    keep = set(re.findall(r'app-1\.[a-f0-9]*\.js', html))
    tracked = set(subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split())
    for f in sorted(os.listdir('.')):
        if f in keep or f in tracked:
            continue
        if re.match(r'^app-1\.[a-f0-9]*\.js$', f) or re.match(r'^patch-module-.*\.py$', f):
            os.remove(f)


if __name__ == '__main__':
    settle_tree(os.environ.get('VP_BASE'))
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    gi = read('.gitignore')
    if 'patch-module-*.py' not in gi:
        write('.gitignore', gi.rstrip('\n') + '\n' + GITIGNORE_ADD)
    land = read('scripts/land.py')
    if 'def refuse_in_tree_module(' not in land:
        land = land.replace('def main():\n', LAND_FN + 'def main():\n', 1)
        land = land.replace('    args = ap.parse_args()\n', LAND_CALL, 1)
        write('scripts/land.py', land)
    write(GUARD, GUARD_SRC.replace('ROUNDNUM', NUM))
    base = os.environ.get('VP_BASE') or subprocess.check_output(['git', 'rev-parse', 'HEAD']).decode().strip()
    module = '/tmp/module-%s-module-out.py' % NUM
    subprocess.check_call(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json',
                           module, base, '.gitignore', 'scripts/land.py', GUARD, 'scripts/prep-%s.py' % NUM])
    print('applied round %s: .gitignore, scripts/land.py, guard %s' % (NUM, GUARD))
    print('base %s' % base)
    print('files .gitignore scripts/land.py %s scripts/prep-%s.py' % (GUARD, NUM))
    print('patch %s' % module)
