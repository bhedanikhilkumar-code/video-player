const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes("globals()['_MERGE_HEAD'] = _head"), 'the head the merge was asked for is recorded');
assert.ok(src.includes("return globals().get('_MERGE_HEAD') or globals().get('_REBUILT_HEAD') or sha"), 'and it is what the proof asks about');
const probe = [
 'import sys', "sys.path.insert(0, 'scripts')", 'import land',
 "land._MERGE_HEAD = 'sent'; land._REBUILT_HEAD = 'rebuilt'",
 "assert land.the_commit_the_merge_carries('old') == 'sent'",
 "land._MERGE_HEAD = None",
 "assert land.the_commit_the_merge_carries('old') == 'rebuilt'",
 "land._REBUILT_HEAD = None",
 "assert land.the_commit_the_merge_carries('old') == 'old'",
 "print('ok')"
].join('\n');
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the merge head is the one we sent');
