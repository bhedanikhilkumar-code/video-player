"""A stand-in for the GitHub API that keeps the objects instead of a table of literals.

Round 12602 (w20), from main: the first version of this stub answered each request from a fixed table, so the
commit it "created" had no tree to read and the ref it "took" had no commit behind it. The landing then stopped on its
own commit-tree check - "does not carry 2 path(s) this landing was given" - which was the check being right and the stub
being incomplete. So every answer here is read back out of the fixture's own git repository:

  - every ref lives on the fixture's origin, so a ref read names the commit that is really there and a delete really
    deletes it;
  - every commit is a real git commit in the worktree, built from the tree and the fileChanges the request carries, so a
    tree read returns exactly what that commit holds and a diff against its parent names exactly the paths it changed;
  - a merge is a real merge commit with main and the branch as its parents, pushed to main.

The one thing it does not model is concurrency: the landing is the only writer in the fixture, so a push that would be
refused for a race is reported as GitHub reports it and nothing else moves.
"""
import base64
import datetime
import io
import json
import os
import subprocess
import urllib.error

W = os.environ['VP_STUB_WORK']
LOG = os.environ['VP_STUB_LOG']
REPO = 'bhedanikhilkumar-code/video-player'
PR_NUMBER = 990301
_PULL = {}


def _fail(code, message):
    raise urllib.error.HTTPError('https://api.github.com/repos/' + REPO, code, message, {},
                                 io.BytesIO(json.dumps({'message': message}).encode()))


def _git(*args, stdin=None):
    return subprocess.run(['git'] + list(args), cwd=W, capture_output=True, text=True, input=stdin)


def _remote(ref):
    """The sha the fixture's origin holds for one ref, or None when it holds no such ref."""
    r = _git('ls-remote', 'origin', ref)
    for line in r.stdout.splitlines():
        sha, name = line.split('\t')
        if name == ref:
            return sha
    return None


def _push(ref, sha, force=False):
    args = ['push', '-q', 'origin']
    if force:
        args.append('--force')
    args.append('%s:%s' % (sha, ref))
    r = _git(*args)
    if r.returncode != 0:
        tail = (r.stderr or '').strip().splitlines()
        _fail(422, tail[-1] if tail else 'Reference cannot be updated')


def _commit(sha):
    r = _git('cat-file', 'commit', sha)
    if r.returncode != 0:
        _fail(404, 'Not Found')
    head, _, message = r.stdout.partition('\n\n')
    tree, parents, date = None, [], '1970-01-01T00:00:00Z'
    for line in head.splitlines():
        if line.startswith('tree '):
            tree = line[5:].strip()
        elif line.startswith('parent '):
            parents.append(line[7:].strip())
        elif line.startswith('committer '):
            date = datetime.datetime.utcfromtimestamp(int(line.split()[-2])).strftime('%Y-%m-%dT%H:%M:%SZ')
    return {'sha': sha, 'tree': {'sha': tree}, 'parents': [{'sha': p} for p in parents],
            'message': message.strip(), 'committer': {'date': date}}


def _entries(sha):
    """Every path in a tree, with the mode and object each one holds."""
    r = _git('ls-tree', '-r', sha)
    if r.returncode != 0:
        _fail(404, 'Not Found')
    out = {}
    for line in r.stdout.splitlines():
        meta, _, path = line.partition('\t')
        mode, kind, obj = meta.split()
        out[path] = (mode, kind, obj)
    return out


def _write_tree(entries):
    """A tree for these entries, built through a scratch index so nesting and order are git's business, not ours."""
    idx = os.path.join(W, '.git', 'stub-index-%d' % os.getpid())
    env = dict(os.environ, GIT_INDEX_FILE=idx)
    try:
        subprocess.run(['git', 'read-tree', '--empty'], cwd=W, env=env, capture_output=True, check=True)
        lines = ''.join('%s %s\t%s\n' % (mode, obj, path) for path, (mode, _kind, obj) in entries.items())
        r = subprocess.run(['git', 'update-index', '--add', '--index-info'], cwd=W, env=env, input=lines,
                           capture_output=True, text=True)
        if r.returncode != 0:
            _fail(422, (r.stderr or 'the tree could not be written').strip().splitlines()[-1])
        r = subprocess.run(['git', 'write-tree'], cwd=W, env=env, capture_output=True, text=True)
        if r.returncode != 0:
            _fail(422, (r.stderr or 'the tree could not be written').strip().splitlines()[-1])
        return r.stdout.strip()
    finally:
        if os.path.exists(idx):
            os.unlink(idx)


def _tree_from(base_sha, additions, deletions):
    """The tree a commit on this base has once the request's fileChanges are applied."""
    entries = _entries(base_sha) if base_sha else {}
    for gone in deletions or []:
        entries.pop(gone.get('path'), None)
    for add in additions or []:
        blob = subprocess.run(['git', 'hash-object', '-w', '--stdin'], cwd=W,
                              input=base64.b64decode(add['contents']), capture_output=True)
        if blob.returncode != 0:
            _fail(422, 'the blob for %s could not be written' % add.get('path'))
        entries[add['path']] = ('100644', 'blob', blob.stdout.decode().strip())
    return _write_tree(entries)


def _make_commit(tree, parents, message):
    args = ['commit-tree', tree]
    for p in parents:
        args += ['-p', p]
    r = subprocess.run(['git'] + args, cwd=W, input=message, capture_output=True, text=True)
    if r.returncode != 0:
        _fail(422, (r.stderr or 'the commit could not be created').strip().splitlines()[-1])
    return r.stdout.strip()


def _changed_paths(sha, parents):
    """The paths this commit changed against its first parent, which is the file list GitHub reports for a commit."""
    if parents:
        r = _git('diff-tree', '-r', '--no-commit-id', '--name-only', parents[0], sha)
    else:
        r = _git('ls-tree', '-r', '--name-only', sha)
    return [{'filename': p} for p in r.stdout.splitlines() if p]


def api(method, path, body=None, tok=None):
    with open(LOG, 'a') as fh:
        fh.write(json.dumps({'method': method, 'path': path}) + '\n')
    body = body or {}

    if method == 'GET' and '/git/matching-refs/' in path:
        prefix = path.split('/git/matching-refs/', 1)[1]
        r = _git('ls-remote', 'origin', 'refs/' + prefix + '*')
        refs = []
        for line in r.stdout.splitlines():
            sha, name = line.split('\t')
            refs.append({'ref': name, 'object': {'sha': sha}})
        return refs

    if method == 'GET' and '/contents/' in path:
        # Round w13: the landing reads the version package.json carries in the merge, so the stand-in answers the file from
        # this fixture's own repository at the ref it was asked for. A stub that answered nothing here made every landing
        # stop at "the merge carries no package.json version", which is the stub's gap and not the landing's fault.
        name = path.split('/contents/', 1)[1].split('?')[0]
        ref = (path.split('ref=', 1)[1] if 'ref=' in path else 'origin/main').split('&')[0]
        r = _git('show', '%s:%s' % (ref, name))
        if r.returncode != 0:
            _fail(404, 'Not Found')
        return {'content': base64.b64encode(r.stdout.encode('utf-8')).decode('ascii'), 'encoding': 'base64',
                'name': name, 'path': name}

    if method == 'POST' and path.endswith('/git/refs'):
        ref = body.get('ref')
        if _remote(ref):
            _fail(422, 'Reference already exists')
        _push(ref, body.get('sha'))
        return {'ref': ref, 'object': {'sha': body.get('sha'), 'type': 'commit'}}

    if method in ('PATCH', 'DELETE') and '/git/refs/' in path:
        ref = 'refs/' + path.split('/git/refs/', 1)[1]
        if not _remote(ref):
            _fail(422, 'Reference does not exist')
        if method == 'DELETE':
            _push(ref, '')
        else:
            _push(ref, body.get('sha'), force=bool(body.get('force')))
        return {}

    if method == 'GET' and '/git/refs/' in path:
        # The plural read is the landing's confirmation that a branch it deleted is really gone: no matching ref is a 404.
        ref = 'refs/' + path.split('/git/refs/', 1)[1]
        sha = _remote(ref)
        if not sha:
            _fail(404, 'Not Found')
        return [{'ref': ref, 'object': {'sha': sha, 'type': 'commit'}}]

    if method == 'GET' and '/git/ref/' in path:
        ref = 'refs/' + path.split('/git/ref/', 1)[1]
        sha = _remote(ref)
        if not sha:
            _fail(404, 'Not Found')
        return {'ref': ref, 'object': {'sha': sha, 'type': 'commit'}}

    if method == 'GET' and '/git/trees/' in path:
        sha = path.split('/git/trees/', 1)[1].split('?')[0]
        return {'sha': sha, 'truncated': False,
                'tree': [{'path': p, 'mode': mode, 'type': kind, 'sha': obj}
                         for p, (mode, kind, obj) in _entries(sha).items()]}

    if method == 'GET' and '/git/commits/' in path:
        return _commit(path.split('/git/commits/', 1)[1])

    if method == 'POST' and path.endswith('/git/commits'):
        sha = _make_commit(body['tree'], body.get('parents') or [], body.get('message') or '')
        return {'sha': sha, 'tree': {'sha': body['tree']}, 'message': body.get('message') or ''}

    if method == 'POST' and path == '/graphql':
        query = body.get('query') or ''
        sent = (body.get('variables') or {}).get('input') or {}
        if 'createCommitOnBranch' not in query:
            return {'data': {}}
        head = sent.get('expectedHeadOid')
        changes = sent.get('fileChanges') or {}
        tree = _tree_from(head, changes.get('additions'), changes.get('deletions'))
        lines = sent.get('message') or {}
        message = (lines.get('headline') or '') + '\n\n' + (lines.get('body') or '')
        sha = _make_commit(tree, [head] if head else [], message.rstrip() + '\n')
        branch = (sent.get('branch') or {}).get('branchName')
        _push('refs/heads/' + branch, sha)
        return {'data': {'createCommitOnBranch': {'commit': {'oid': sha}}}}

    if method == 'GET' and '/check-runs' in path:
        return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'completed', 'conclusion': 'success'}]}

    if method == 'GET' and '/commits/' in path:
        sha = path.split('/commits/', 1)[1].split('?')[0]
        info = _commit(sha)
        parents = [p['sha'] for p in info['parents']]
        return {'sha': sha, 'commit': {'tree': info['tree'], 'committer': info['committer'],
                                       'verification': {'verified': True, 'reason': 'valid'}},
                'parents': [{'sha': p} for p in parents], 'message': info['message'],
                'files': _changed_paths(sha, parents)}

    if method == 'POST' and path.endswith('/pulls'):
        head = body.get('head')
        _PULL.update({'number': PR_NUMBER, 'head': head})
        return {'number': PR_NUMBER, 'head': {'ref': head, 'sha': _remote('refs/heads/' + head)},
                'base': {'ref': 'main'}, 'title': body.get('title'), 'state': 'open',
                'html_url': 'https://github.com/%s/pull/%d' % (REPO, PR_NUMBER)}

    if method == 'GET' and '/pulls/' in path:
        return {'number': PR_NUMBER, 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                'head': {'ref': _PULL.get('head')}}

    if method == 'PUT' and path.endswith('/merge'):
        head_sha = _remote('refs/heads/' + _PULL.get('head'))
        main_sha = _remote('refs/heads/main')
        if not head_sha or not main_sha:
            _fail(405, 'Pull Request is not mergeable')
        # The branch is always built on the main this fixture started from, so the merged tree is the branch's tree.
        tree = _commit(head_sha)['tree']['sha']
        merge_sha = _make_commit(tree, [main_sha, head_sha],
                                 (body.get('commit_title') or 'Merge') + '\n')
        _push('refs/heads/main', merge_sha)
        return {'sha': merge_sha, 'merged': True, 'message': 'Pull Request successfully merged'}

    return {}
