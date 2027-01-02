// GUARD-BUDGET: 60 s
// Round 16036 (w13), from w21's 16130: the plan's --delete came from an earlier pass and the module was rebuilt on the moved base, so the
// landing was refused for not declaring the deletion of a bundle the tree still carries, referenced and unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def drop_unchanged_deletions(root, base, deletes, patches=()):'),
  'a delete target the tree still carries unchanged must be recognised as no deletion at all');
assert.equal((src.match(/drop_unchanged_deletions\(root, args\.base, args\.delete, patches_for_check\(args\)\)/g) || []).length, 2,
  'and both places that finalise the delete list - before the gate and in the lock - drop it');
assert.equal((src.match(/but the tree carries it unchanged, so the removal is dropped/g) || []).length, 2,
  'the lane is told which path was dropped, in both places');
assert.ok(src.includes("_rule_fixture(root, 'drop-unchanged.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os, sys
sys.path.insert(0, 'scripts')
import land
spec = importlib.util.spec_from_file_location('du', os.path.join('tests', 'fixtures', 'drop-unchanged.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert m.drop(True, 'a' * 64, 'a' * 64) is True, 'present and identical: nothing is being removed'
assert m.drop(True, 'a' * 64, 'b' * 64) is False, 'present and changed is a change, not a deletion'
assert m.drop(False, None, 'a' * 64) is False, 'gone from the tree is the deletion the module must declare'
assert m.drop(True, 'a' * 64, None) is False, 'a path the base never had is not a deletion of the base'
assert m.drop(True, None, None) is False, 'an unreadable hash drops nothing'

# the whole helper, on this tree: package.json is tracked and unchanged here, so it is dropped; a path nobody has is kept
kept, dropped = land.drop_unchanged_deletions('.', 'HEAD', ['package.json', 'no/such/file.js'])
assert dropped == ['package.json'], 'a tracked, unchanged path is dropped: ' + repr(dropped)
assert kept == ['no/such/file.js'], 'and a path the base does not carry is kept: ' + repr(kept)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a deletion the tree does not need is dropped');
