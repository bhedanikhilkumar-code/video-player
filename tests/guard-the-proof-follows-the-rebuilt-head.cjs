// GUARD-BUDGET: 60 s
// Round 16328 (w13), from 16324 and 16327: both merged, both aborted with SHA_FINAL is NOT proved.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def the_commit_the_merge_carries(sha)'), 'the commit the merge carries has a name');
assert.ok(src.includes("globals()['_REBUILT_HEAD'] = made"), 'a rebuild records the head it made');
assert.ok(src.includes('the_commit_the_merge_carries(sha), merge[\'sha\'], pr.get(\'number\')'), 'the merge line names it');
assert.ok(src.includes("% (the_commit_the_merge_carries(sha), merge['sha'], parents)"), 'and the proof compares it');

const probe = `
import sys
sys.path.insert(0, 'scripts')
import land

# nothing rebuilt: the landing own commit is the one the merge carries
land.__dict__.pop('_REBUILT_HEAD', None)
assert land.the_commit_the_merge_carries('abc') == 'abc', land.the_commit_the_merge_carries('abc')

# a rebuild happened: the merge carries the rebuilt head, and the proof must ask about that one
land._REBUILT_HEAD = 'rebuilt'
assert land.the_commit_the_merge_carries('abc') == 'rebuilt', land.the_commit_the_merge_carries('abc')
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the proof follows the rebuilt head');
