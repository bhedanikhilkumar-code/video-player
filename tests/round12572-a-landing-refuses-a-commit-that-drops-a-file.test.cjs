// Round 12572 (worker 4), from main and w15's 12536: that landing committed the note and the ledger, left the test named in
// --files untracked, and reported success - so main carried a note describing a guard that was not in the tree.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
sys.argv = ['land.py']
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec); m.__name__ = 'land'; spec.loader.exec_module(m)
tree = ['docs/lane-notes/w15.md', 'rounds/NUMBERS.md', 'index.html']
print(json.dumps({
  'dropped': m.absent_paths(tree, ['docs/lane-notes/w15.md', 'rounds/NUMBERS.md', 'tests/round12536-x.test.cjs']),
  'whole': m.absent_paths(tree, ['docs/lane-notes/w15.md', 'rounds/NUMBERS.md']),
  'deleted': m.absent_paths(tree, ['docs/lane-notes/w15.md', 'app-1.0123456789.js'], ['app-1.0123456789.js']),
  'none': m.absent_paths(tree, []),
  'survived': m.still_present(tree, ['app-1.0123456789.js', 'index.html']),
  'deleted_ok': m.still_present(tree, ['app-1.0123456789.js']),
}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const r = JSON.parse(out.trim().split('\n').pop());

assert.deepEqual(r.dropped, ['tests/round12536-x.test.cjs'], 'the dropped test is named, and only it: ' + JSON.stringify(r.dropped));
assert.deepEqual(r.whole, [], 'a commit carrying every path names nothing: ' + JSON.stringify(r.whole));
assert.deepEqual(r.deleted, [], 'a file the round deletes is not missing: ' + JSON.stringify(r.deleted));
assert.deepEqual(r.none, [], 'and a round with no files says nothing: ' + JSON.stringify(r.none));
assert.deepEqual(r.survived, ['index.html'], 'a deletion the commit still carries is named, and only it: ' + JSON.stringify(r.survived));
assert.deepEqual(r.deleted_ok, [], 'and a deletion that did land names nothing: ' + JSON.stringify(r.deleted_ok));
console.log('PASS a landing names the paths its commit does not carry, and the deletions it did not make');
