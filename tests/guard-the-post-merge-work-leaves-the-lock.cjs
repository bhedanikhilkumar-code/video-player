// GUARD-BUDGET: 60 s
// Round 16043 (w13): the merge is the last thing that needs the lock. The branch delete, the tag, the Release and the Pages read ran inside it,
// and every other lane waited through them for work that no longer needs exclusivity.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

// The merge path: the lock goes back after the merge is proved and before the branch delete, and the work owed is written down first.
const at = src.indexOf("print('  PR #%s %s' % (pr['number'], pr['html_url']))");
assert.ok(at > 0, 'the merge path is where the proof, the branch delete and the release are');
const after = src.slice(at, at + 1800);
const iQueue = after.indexOf('queue_postmerge(tok, merge[\'sha\']');
const iRelease = after.indexOf('release_lock_phased(tok, landed=');
const iDrop = after.indexOf('drop_branch(tok, args.branch, root)');
const iPublish = after.indexOf('maybe_publish_release(tok, merge[\'sha\'], args.files)');
assert.ok(iQueue > 0, 'the work still owed is written down before the lock goes');
assert.ok(iRelease > 0, 'and the lock goes back inside the merge path');
assert.ok(iQueue < iRelease, 'the entry is written first: a call that dies between the two must not lose the work');
assert.ok(iRelease < iDrop, 'the branch delete runs after the lock is given back');
assert.ok(iRelease < iPublish, 'and so does the release');
assert.ok(after.includes('clear_postmerge(tok, merge[\'sha\'])') && after.includes('drain_postmerge(tok, root)'),
  'and the entry comes down when the steps are done, with earlier ones drained');
assert.ok(src.includes("_rule_fixture(root, 'postmerge-queue.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import io, sys
sys.path.insert(0, 'scripts')
import land
assert land.api_stub() is None, 'no stub in this drive'

calls = []
def fake_api(method, path, body=None, tok=None, quiet=False):
    calls.append((method, path, body))
    if method == 'GET' and '/git/commits/' in path:
        return {'tree': {'sha': 'mergetree'}}
    if method == 'POST' and path.endswith('/git/commits'):
        return {'sha': 'queuesha'}
    if '/git/matching-refs/' in path:
        return [
            {'ref': 'refs/postmerge/aaa111bbb222', 'object': {'sha': 'q1'}},
            {'ref': 'refs/postmerge/ccc333ddd444', 'object': {'sha': 'q2'}},
        ]
    if path.endswith('/git/commits/q1') or path.endswith('/git/commits/q2'):
        raise SystemExit('unexpected')
    return {}
land.api = fake_api

# a queue entry is a commit and a ref, and it names what is owed
ok = land.queue_postmerge('t0ken', 'aaa111bbb222333444', 'w13/round-1', '.', True)
assert ok is True
kinds = [(c[0], c[1].rsplit('/', 1)[-1]) for c in calls]
assert kinds == [('GET', 'aaa111bbb222333444'), ('POST', 'commits'), ('POST', 'refs')], kinds
assert calls[2][2]['ref'] == 'refs/postmerge/aaa111bbb222', 'the entry is one ref per landed merge'
msg = calls[1][2]['message']
assert 'aaa111bbb222333444' in msg and 'w13/round-1' in msg and 'version owed' in msg, msg

# the drain finishes an entry, and leaves the one whose release fails
calls[:] = []
def api2(method, path, body=None, tok=None, quiet=False):
    calls.append((method, path))
    if '/git/matching-refs/' in path:
        return [
            {'ref': 'refs/postmerge/aaa111bbb222', 'object': {'sha': 'q1'}},
            {'ref': 'refs/postmerge/ccc333ddd444', 'object': {'sha': 'q2'}},
        ]
    if path.endswith('/git/commits/q1'):
        return {'message': 'postmerge aaa111bbb222333444 branch w13/round-1 version owed'}
    if path.endswith('/git/commits/q2'):
        return {'message': 'postmerge ccc333ddd444555666 branch w13/round-2 version owed'}
    return {}
land.api = api2
dropped = []
def fake_drop(tok, branch, root):
    dropped.append(branch)
land.drop_branch = fake_drop
cut = []
def fake_publish(tok, merge_sha):
    if merge_sha.startswith('ccc'):
        raise RuntimeError('the tag push was refused')
    cut.append(merge_sha)
land.publish_release_for_resume = fake_publish

finished = land.drain_postmerge('t0ken', '.')
assert finished == 1, 'one entry finished, one left: %r' % (finished,)
assert 'w13/round-1' in dropped and 'w13/round-2' in dropped, 'both branches are tried'
assert cut == ['aaa111bbb222333444'], 'only the entry that worked is released: %r' % (cut,)
deleted = [p for (m, p) in calls if m == 'DELETE']
assert deleted == ['/repos/%s/git/refs/postmerge/aaa111bbb222' % land.REPO], 'and only it is taken down: %r' % (deleted,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the post-merge work leaves the lock');
