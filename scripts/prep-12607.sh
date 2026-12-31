#!/bin/sh
# Round 12607 (w21) prep: apply the stack clean-tree fix onto the tree this runs on, and write the guard for it.
#
# A stack starts from the base, so the round's change cannot be sitting in the tree when the landing begins - it is
# applied here instead, by the anchor the old text gives. The file is written once, from the new text, so a patch that
# cannot apply leaves it as it was (tests/README.md's first trap).
set -eu
python3 - <<'PYFIX'
import io, sys
p = 'scripts/land.py'
src = io.open(p, encoding='utf-8').read()

old_a = r'''def stack_dirt(status_text):
    """The lines of `git status --porcelain` that make a stack's starting tree dirty.

    Round 11227, from w12: the desk writes the round's ledger line before the gate, and a stack's clean check ran after that
    write - so a stack could never add its first round's line, and w12 landed three singles instead of saving two gates.
    rounds/NUMBERS.md and the bytecode cache are the desk's own output rather than a lane's leftovers, and they are the same
    two paths round 11216 took out of the gated hash; every other line still refuses the stack, including an untracked probe
    file, because that is the case the check exists for.
    """
    out = []
    for line in (status_text or '').splitlines():
        path = line[3:].strip()
        if path == LEDGER or '__pycache__' in path:
            continue
        out.append(line)
    return out
'''

new_a = r'''# Round 12607 (w21): the untracked paths a stack's clean check has no business refusing.
#
# The check exists to stop a tree that already carries another round's edits: a commit built from that tree lands work
# nobody reviewed, with every test green. A path that no commit could ever carry is not that. node_modules is the case
# that matters - the gate reads acorn out of it, so every tree able to pass the gate has one, and the check therefore
# refused every lane that could have landed. It is named here rather than left to the ignore rules because this repo
# does not ignore it, and a reader should not have to work out why it is missing from the list below.
UNTRACKED_NEVER_A_ROUND = ('node_modules',)


def git_ignores(root, path):
    """Whether git's own ignore rules cover path, asked of git rather than re-derived here.

    The rules are spread over .gitignore, .git/info/exclude and the user's global excludes, and a lane in a linked
    worktree cannot add to the middle one (its .git is a file pointing at the parent's repository), which is how this
    defect was first met. Asking git is the only reading that cannot drift from the rules the tree actually has.
    """
    try:
        return subprocess.run(['git', 'check-ignore', '-q', '--', path], cwd=root,
                              capture_output=True).returncode == 0
    except OSError:
        return False


def stack_dirt(status_text, root=None):
    """The lines of `git status --porcelain` that make a stack's starting tree dirty.

    Round 11227, from w12: the desk writes the round's ledger line before the gate, and a stack's clean check ran after that
    write - so a stack could never add its first round's line, and w12 landed three singles instead of saving two gates.
    rounds/NUMBERS.md and the bytecode cache are the desk's own output rather than a lane's leftovers, and they are the same
    two paths round 11216 took out of the gated hash; every other line still refuses the stack, including an untracked probe
    file, because that is the case the check exists for.

    Round 12607 (w21): an untracked path is dirt only when a commit could carry it. A path git itself ignores is left to
    the ignore rules, and node_modules is named in UNTRACKED_NEVER_A_ROUND - without either, the check refused every lane
    whose tree could pass the gate, because passing the gate is what needs node_modules. A tracked change is dirt whatever
    its path, and an untracked file no rule covers is still refused, so the hazard the check exists for is unchanged.
    """
    out = []
    for line in (status_text or '').splitlines():
        status, path = line[:2], line[3:].strip()
        if path == LEDGER or '__pycache__' in path:
            continue
        if status == '??':
            if any(part in UNTRACKED_NEVER_A_ROUND for part in path.strip('/').split('/')):
                continue
            if root and git_ignores(root, path):
                continue
        out.append(line)
    return out
'''

old_b = r'''        # Round 11227: the desk's own ledger line and bytecode cache are not a dirty tree. Everything else is.
        dirty = '\n'.join(stack_dirt(subprocess.run(['git', 'status', '--porcelain'], cwd=root,
                                                    capture_output=True, text=True).stdout)).strip()
        if dirty:
            stop(2, 'a stack must start from the base and this tree is not clean: %s. Nothing was committed. Untracked files '
                    'count - a probe file left in the tree is enough to refuse the stack. A refused attempt leaves its rounds in the '
                    'tree, an idempotent prep then does nothing, and the commit built from that tree carries the other round\'s work '
                    'with every test green. Commit, stash or reset the tree, then land the stack.'
                 % '; '.join(dirty.splitlines()[:8]))
'''

new_b = r'''        # Round 11227: the desk's own ledger line and bytecode cache are not a dirty tree. Everything else is.
        # Round 12607 (w21): neither is an untracked path git ignores, nor node_modules - see stack_dirt for why the tree
        # that can pass the gate always has one. The root is passed so the ignore rules are the tree's own, not a guess.
        dirty = '\n'.join(stack_dirt(subprocess.run(['git', 'status', '--porcelain'], cwd=root,
                                                    capture_output=True, text=True).stdout, root)).strip()
        if dirty:
            stop(2, 'a stack must start from the base and this tree is not clean: %s. Nothing was committed. Untracked files '
                    'count - a probe file left in the tree is enough to refuse the stack - except the ones git itself ignores '
                    'and node_modules, which no commit can carry and the gate needs. A refused attempt leaves its rounds in the '
                    'tree, an idempotent prep then does nothing, and the commit built from that tree carries the other round\'s work '
                    'with every test green. Commit, stash or reset the tree, then land the stack.'
                 % '; '.join(dirty.splitlines()[:8]))
'''

for name, old, new in (('A', old_a, new_a), ('B', old_b, new_b)):
    if src.count(old) != 1:
        sys.exit('anchor %s found %d times' % (name, src.count(old)))
    src = src.replace(old, new)

io.open(p, 'w', encoding='utf-8').write(src)
print('patched land.py')

PYFIX
cat > tests/round12607-a-stack-ignores-an-untracked-node-modules.test.cjs <<'TESTEOF'
// Round 12607 (w21), tooling: the stack path refused every lane that could pass the gate.
//
// A stack's clean check exists to stop a tree that already carries another round's edits - a commit built from that
// tree lands work nobody reviewed, with every test green. It read `git status --porcelain` and called every line dirt,
// so `?? node_modules/` refused the stack. The gate reads acorn out of node_modules, so a tree able to pass the gate
// always has one: the refusal was circular and it hit every lane fleet-wide ("a stack must start from the base and this
// tree is not clean: ?? node_modules/"). A lane in a linked worktree could not even ignore the directory, because a
// worktree's .git is a file and .git/info/exclude is not writable from inside it.
//
// This runs the rule against real `git check-ignore` on a throwaway repository rather than reading the source for it:
// an untracked node_modules and an untracked path git ignores are not dirt, and a tracked change and an untracked probe
// file still are - the check earns its keep for those two.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const PY = `
import json, os, subprocess, sys, tempfile
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

tmp = tempfile.mkdtemp(prefix='stack12607-')
def git(*a): return subprocess.run(['git'] + list(a), cwd=tmp, capture_output=True, text=True)
git('init', '-q'); git('config', 'user.email', 'a@b.c'); git('config', 'user.name', 'probe')
open(os.path.join(tmp, '.gitignore'), 'w').write('dist/\\n')
open(os.path.join(tmp, 'tracked.md'), 'w').write('base\\n')
git('add', '.'); git('commit', '-q', '-m', 'base')
os.makedirs(os.path.join(tmp, 'node_modules', 'acorn'), exist_ok=True)
open(os.path.join(tmp, 'node_modules', 'acorn', 'package.json'), 'w').write('{}\\n')
os.makedirs(os.path.join(tmp, 'dist'), exist_ok=True)
open(os.path.join(tmp, 'dist', 'bundle.js'), 'w').write('built\\n')
open(os.path.join(tmp, 'probe.txt'), 'w').write('left behind\\n')
status = git('status', '--porcelain').stdout
def dirt(*a):
    # the tree before this round took one argument, so a probe that assumed two would crash instead of saying what is
    # wrong; a guard that reports a shape is more useful than a traceback
    try:
        return m.stack_dirt(*a)
    except TypeError as e:
        return ['<error: %s>' % e]
print(json.dumps({
  'status': status,
  'real': dirt(status, tmp),
  'no_root': dirt('?? node_modules/', None),
  'nested': dirt('?? server/node_modules/x/package.json', None),
  'tracked_edit': dirt(' M tracked.md', tmp),
  'staged_add': dirt('A  new.md', tmp),
  'probe': dirt('?? probe.txt', tmp),
  'ignored': dirt('?? dist/bundle.js', tmp),
  'ledger': dirt('?? rounds/NUMBERS.md', tmp),
  'bytecode': dirt('?? scripts/__pycache__/land.cpython-310.pyc', tmp),
}))
`;
const out = execFileSync('python3', ['-B', '-c', PY], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop();
const r = JSON.parse(out);

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a real tree carrying node_modules is clean, and the untracked probe file in it is not', () => {
  assert.match(r.status, /\?\? node_modules\//, 'the probe repository does not reproduce the defect: ' + JSON.stringify(r.status));
  assert.match(r.status, /\?\? probe\.txt/, 'the probe file is missing from the probe repository: ' + JSON.stringify(r.status));
  assert.deepEqual(r.real, ['?? probe.txt'], 'the clean check called something else dirt: ' + JSON.stringify(r.real));
});

check('node_modules is named, so the rule holds without a repository to ask', () => {
  assert.deepEqual(r.no_root, [], 'an untracked node_modules was still dirt: ' + JSON.stringify(r.no_root));
});

check('a nested node_modules counts too, because a lane may keep one under a subdirectory', () => {
  assert.deepEqual(r.nested, [], 'a nested node_modules was still dirt: ' + JSON.stringify(r.nested));
});

check('a modified tracked file is still refused - that is the hazard the check exists for', () => {
  assert.deepEqual(r.tracked_edit, [' M tracked.md'], 'a tracked edit was waved through: ' + JSON.stringify(r.tracked_edit));
});

check('a staged addition is still refused', () => {
  assert.deepEqual(r.staged_add, ['A  new.md'], 'a staged addition was waved through: ' + JSON.stringify(r.staged_add));
});

check('an untracked file no rule covers is still refused', () => {
  assert.deepEqual(r.probe, ['?? probe.txt'], 'an untracked probe file was waved through: ' + JSON.stringify(r.probe));
});

check('an untracked path git itself ignores is not dirt', () => {
  assert.deepEqual(r.ignored, [], 'a path the tree ignores was refused: ' + JSON.stringify(r.ignored));
});

check('the ledger row and the bytecode cache are still skipped, as round 11227 left them', () => {
  assert.deepEqual(r.ledger, [], 'the ledger row became dirt again: ' + JSON.stringify(r.ledger));
  assert.deepEqual(r.bytecode, [], 'the bytecode cache became dirt again: ' + JSON.stringify(r.bytecode));
});

check('the clean check hands stack_dirt the tree, so the ignore rules are its own', () => {
  const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
  const block = src.split('if args.rounds:')[1].split('if dirty:')[0];
  assert.match(block, /stack_dirt\(subprocess\.run\(\['git', 'status', '--porcelain'\]/, 'the clean check does not run git status');
  assert.match(block, /\.stdout, root\)/, 'the clean check does not pass the root, so git check-ignore is never asked');
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');


TESTEOF
cp "$0" scripts/prep-12607.sh
printf 'base %s\n' "$(git rev-parse HEAD)"
printf 'files %s\n' 'scripts/land.py tests/round12607-a-stack-ignores-an-untracked-node-modules.test.cjs scripts/prep-12607.sh'
printf 'delete\n'
