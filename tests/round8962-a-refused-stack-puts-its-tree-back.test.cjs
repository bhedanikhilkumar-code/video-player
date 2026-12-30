// Round 8962 (worker 4), tooling: a refused stack leaves its rounds' files in the tree, so the next attempt is refused for a dirty
// tree until someone removes them by hand. w12 hit that tonight.
//
// A stack refuses a dirty tree before its first prep runs, which means everything dirty after that point is the stack's own output -
// so a refusal can put the tree back without touching anything of the lane's. This proves it on a throwaway repository, so the
// check runs the real restore rather than reading the source for it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const PY = `
import json, os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

tmp = tempfile.mkdtemp(prefix='stack8962-')
def git(*a): return subprocess.run(['git'] + list(a), cwd=tmp, capture_output=True, text=True)
git('init', '-q'); git('config', 'user.email', 'a@b.c'); git('config', 'user.name', 'probe')
open(os.path.join(tmp, 'tracked.md'), 'w').write('base\\n')
git('add', 'tracked.md'); git('commit', '-q', '-m', 'base')

open(os.path.join(tmp, 'tracked.md'), 'w').write('edited by round one\\n')
open(os.path.join(tmp, 'new-from-prep.md'), 'w').write('round two\\n')
m._STACK_RESTORE = (tmp, ['tracked.md', 'new-from-prep.md'])
said = m.restore_stack_tree()
print(json.dumps({
  'said': said,
  'tracked': open(os.path.join(tmp, 'tracked.md')).read().strip(),
  'untracked_exists': os.path.exists(os.path.join(tmp, 'new-from-prep.md')),
  'status': git('status', '--porcelain').stdout.strip(),
  'cleared': m._STACK_RESTORE is None,
}))
`;
const out = execFileSync('python3', ['-B', '-c', PY], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop();
const r = JSON.parse(out);

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the tracked file goes back to the base', () => {
  assert.equal(r.tracked, 'base', 'tracked.md still holds the round edit: ' + r.tracked);
});

check('the untracked file a prep created is removed', () => {
  assert.equal(r.untracked_exists, false, 'a file the prep created is still in the tree');
});

check('the tree is clean afterwards and the hook is cleared', () => {
  assert.equal(r.status, '', 'the tree is still dirty: ' + r.status);
  assert.equal(r.cleared, true, 'the hook stayed armed after it ran');
  assert.match(String(r.said), /restored the tree after the refusal/, 'the landing did not say what it did: ' + r.said);
});

check('stop() is the thing that runs it, so every refusal path restores', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  const body = src.split('def stop(code, msg, extra=None):')[1].split('sys.exit(code)')[0];
  assert.match(body, /restore_stack_tree\(\)/, 'stop() does not call the restore');
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
