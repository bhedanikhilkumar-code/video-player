const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const needs = fs.readFileSync(path.join(root, 'rounds/needs-tag.md'), 'utf8');
assert.ok(!/^\| v320\.9 \|/m.test(needs), 'the invented v320.9 row is gone');
assert.ok(!/^\| v320\.6 \|/m.test(needs), 'the invented v320.6 row is gone');
const probe = String.raw`
import sys
sys.path.insert(0, 'scripts')
import land
commits = [
    {'sha': 'a' * 40, 'parents': [{'sha': 'p1'}]},                      # a round commit
    {'sha': 'b' * 40, 'parents': [{'sha': 'p1'}, {'sha': 'p2'}]},       # a merge
    {'sha': 'c' * 40, 'parents': [{'sha': 'p1'}, {'sha': 'p2'}]},       # a merge
]
land.api = lambda method, path, body=None, tok=None, quiet=False: commits
got = land.recent_merge_shas('tok', 20)
assert got == ['b' * 40, 'c' * 40], got
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - the sweep sees merges only, and the invented debts are gone');
