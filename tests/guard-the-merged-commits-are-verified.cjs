const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def the_merged_commits_are_verified(tok, merge_sha, commit_sha)'), 'the rule has a name');
assert.ok(src.includes("the_merged_commits_are_verified(tok, merge.get('sha'), the_commit_the_merge_carries(sha))"), 'and it is asked after the proof line');
const probe = [
 'import sys', "sys.path.insert(0, 'scripts')", 'import land',
 "answers = {'m': {'commit': {'verification': {'verified': True}}}, 'c': {'commit': {'verification': {'verified': True}}}}",
 'land.api = lambda method, path, body=None, tok=None, quiet=False: answers[path.rsplit("/", 1)[-1]]',
 "land.the_merged_commits_are_verified('t', 'm', 'c')",
 "answers['c'] = {'commit': {'verification': {'verified': False, 'reason': 'unsigned'}}}",
 'stopped = False', 'try:', "    land.the_merged_commits_are_verified('t', 'm', 'c')",
 'except BaseException:', '    stopped = True',
 "assert stopped, 'an unsigned round commit inside the merge must fail the landing'",
 "print('ok')"
].join('\n');
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the merged commits are proved verified');
