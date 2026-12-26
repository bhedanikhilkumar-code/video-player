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
  // the first 'if args.rounds:' block is not the clean check any more: a later round added an earlier block with
  // that same header, so find the block that names stack_dirt rather than the first one with that name
  const block = src.split('if args.rounds:').slice(1)
    .map((part) => part.split('if dirty:')[0])
    .filter((part) => /stack_dirt\(/.test(part))[0] || '';
  assert.match(block, /stack_dirt\(subprocess\.run\(\['git', 'status', '--porcelain'\]/, 'the clean check does not run git status');
  // a later round passes rounds= as well, so the root is matched by position rather than as the only argument
  assert.match(block, /\.stdout,\s*root/, 'the clean check does not pass the root, so git check-ignore is never asked');
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');


