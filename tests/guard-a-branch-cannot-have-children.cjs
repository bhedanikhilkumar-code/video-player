// GUARD-BUDGET: 60 s
// Round 16231 (w13), from w19's five 422s: {"message":"Reference update failed"} is git refusing to create refs/heads/w19 while refs/heads/w19/x
// exists - a ref cannot exist beside its own children. Nine stale branches under the lane name blocked every landing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def clear_nested_branches(tok, branch):'), 'the children of the branch are cleared before it is created');
assert.ok(src.includes("if nested_branches_are_cleared():"), 'and the create asks the rule first');
assert.ok(src.indexOf('clear_nested_branches(tok, args.branch)') < src.indexOf("{'ref': 'refs/heads/' + args.branch, 'sha': base}"),
  'before the ref is created, not after');
assert.ok(src.includes("if not name.startswith('refs/heads/%s/' % branch):"), 'only refs under the branch are touched');

const probe = `
import io, sys
sys.path.insert(0, 'scripts')
import land

deleted = []
def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and '/git/matching-refs/heads/' in path:
        return [
            {'ref': 'refs/heads/w19/13505-lookup-a'},
            {'ref': 'refs/heads/w19/round-1'},
            {'ref': 'refs/heads/w19'},          # the branch itself, which must not be touched
            {'ref': 'refs/heads/w20/round-2'},  # another lane, which must not be touched
        ]
    if method == 'DELETE':
        deleted.append(path)
        return {}
    return {}
land.api = fake_api

n = land.clear_nested_branches('t0ken', 'w19')
assert n == 2, 'two nested refs deleted: %r' % (n,)
assert deleted == ['/repos/%s/git/refs/heads/w19/13505-lookup-a' % land.REPO,
                   '/repos/%s/git/refs/heads/w19/round-1' % land.REPO], deleted
assert not any(p.endswith('/w19') for p in deleted), 'the branch itself is never deleted'
assert not any('w20' in p for p in deleted), 'and nothing outside it is touched'

deleted[:] = []
assert land.clear_nested_branches('t0ken', '') == 0 and deleted == [], 'no branch, nothing to do'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a branch cannot have children');
