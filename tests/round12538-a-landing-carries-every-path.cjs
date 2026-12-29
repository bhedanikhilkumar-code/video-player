// Round 12538 (w15): a landing carries every path it was given, or it refuses.
//
// Round 12536's prep printed its own files line, that plan replaced --files, and the test file the round was handed never
// reached the commit - while the round's test ran from the worktree and passed. The note landed describing a guard that was
// not in the tree, and nothing in the landing noticed. dropped_paths is the comparison the landing now makes against the
// commit's own file list, and this test holds its three cases.
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const ask = (files, del, carried) => {
  const code = [
    'import sys, json',
    'sys.path.insert(0, ' + JSON.stringify(path.join(root, 'scripts')) + ')',
    'import land',
    'files = json.loads(' + JSON.stringify(JSON.stringify(files)) + ')',
    'gone = json.loads(' + JSON.stringify(JSON.stringify(del)) + ')',
    'carried = set(json.loads(' + JSON.stringify(JSON.stringify(carried)) + '))',
    'print(json.dumps(land.dropped_paths(files, gone, carried)))'
  ].join('\n');
  return JSON.parse(execFileSync('python3', ['-c', code], { cwd: root, encoding: 'utf8' }).trim());
};

// the shape 12536 landed in: the note and the ledger in the commit, the test file the round was given left behind
assert.deepStrictEqual(
  ask(['docs/lane-notes/w15.md', 'tests/round12536-one-bundle-in-the-tree.cjs'], [], ['docs/lane-notes/w15.md', 'rounds/NUMBERS.md']),
  ['tests/round12536-one-bundle-in-the-tree.cjs'],
  'a path the commit does not carry was not reported'
);
// everything carried: nothing to report
assert.deepStrictEqual(ask(['a.md', 'b.cjs'], [], ['a.md', 'b.cjs']), [], 'a complete commit was reported as incomplete');
// a deletion is not an addition, and must not be called dropped
assert.deepStrictEqual(ask(['a.md', 'gone.js'], ['gone.js'], ['a.md']), [], 'a deletion was reported as a dropped path');

console.log('PASS round12538: a commit missing a path it was given reports that path, a complete commit reports nothing, and a deletion is not a drop');
