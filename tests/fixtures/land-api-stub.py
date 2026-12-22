"""A stand-in GitHub API for guards that drive a whole landing.

Round TBD (worker 4). land.py uses this module instead of its HTTP calls when VP_LAND_API_STUB names it, so a guard can drive
prep, row, commit, pull request, merge and finish without the repository token. It answers the endpoints a landing uses and
records every call, so a guard can assert what the landing did rather than what it printed.
"""
import json
import os

CALLS = []
STATE = {'main': os.environ.get('VP_LAND_API_STUB_MAIN') or 'a' * 40, 'commit': 'd' * 40, 'merge': 'c' * 40, 'pr': 1,
         'claims': json.loads(os.environ.get('VP_LAND_API_STUB_CLAIMS') or '{}')}


def calls_path():
    return os.environ.get('VP_LAND_API_STUB_LOG') or ''


def api(method, path, body=None, tok=None):
    CALLS.append({'method': method, 'path': path, 'body': body})
    log = calls_path()
    if log:
        with open(log, 'w', encoding='utf-8') as fh:
            json.dump(CALLS, fh)
    if '/matching-refs/' in path:
        # Round 12708 (w4): a guard that drives --claim has to see the claims that already exist. The claim refs come from
        # VP_LAND_API_STUB_CLAIMS, {number: message}, so a guard can stage "w4 already holds this number" without a network.
        if not path.rstrip('/').endswith('claims'):
            return []
        out = []
        for number, value in sorted((STATE.get('claims') or {}).items()):
            # Round 13131 (w4): a value may be a bare message, or {'message', 'sha'} so a guard can show a number being
            # re-claimed at a NEW commit - which is the only way to prove a cache keyed by sha cannot serve a stale holder.
            if isinstance(value, dict):
                message = value.get('message') or ''
                sha = value.get('sha') or str(number).rjust(40, '9')[-40:]
            else:
                message = value
                sha = str(number).rjust(40, '9')[-40:]
            STATE.setdefault('claim_sha', {})[sha] = message
            out.append({'ref': 'refs/claims/' + str(number), 'object': {'sha': sha}})
        return out
    if path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': STATE['main']}}
    if '/git/ref/' in path and method == 'GET':
        if path.endswith('/heads/main'):
            return {'object': {'sha': STATE['main']}}
        # a lock ref nobody holds: the landing has to be able to take it
        import urllib.error
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if path.endswith('/git/refs') and method == 'POST':
        # a claim that already exists answers the way GitHub does, so the caller takes the "already held" branch
        ref = (body or {}).get('ref') or ''
        if ref.startswith('refs/claims/') and ref.rsplit('/', 1)[-1] in (STATE.get('claims') or {}):
            import urllib.error
            raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)
        return {}
    if path.endswith('/git/commits') and method == 'POST':
        return {'sha': 'e' * 40}
    if path.endswith('/git/refs') and method == 'PATCH':
        return {}
    if method == 'DELETE':
        return {}
    if '/graphql' in path:
        # Round 12708 (w4): a guard that lands a stack has to be able to read what each commit carried, and the landing
        # reads a commit's tree back before it opens a pull request. The stub answers that read from the file changes it was
        # handed, accumulated the way a stack builds one commit on the previous one.
        changes = ((body or {}).get('variables') or {}).get('input', {}).get('fileChanges') or {}
        tree = set(STATE.setdefault('tree_paths', []))
        tree |= set(a.get('path') for a in changes.get('additions') or [])
        tree -= set(d.get('path') for d in changes.get('deletions') or [])
        STATE['tree_paths'] = sorted(tree)
        carried = set(STATE.setdefault('commit_files', {}).get(STATE['commit']) or [])
        carried |= set(a.get('path') for a in changes.get('additions') or [])
        carried -= set(d.get('path') for d in changes.get('deletions') or [])
        STATE['commit_files'][STATE['commit']] = sorted(carried)
        return {'data': {'createCommitOnBranch': {'commit': {'oid': STATE['commit']}}}}
    if '/git/trees/' in path:
        sha = path.split('/git/trees/')[1].split('?')[0]
        paths = STATE.get('tree_paths') or []
        return {'tree': [{'path': p, 'type': 'blob'} for p in paths]} if sha == 'f' * 40 else {'tree': []}
    if '/commits/' in path and path.endswith('/check-runs'):
        return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'completed', 'conclusion': 'success'}]}
    if '/commits/' in path and method == 'GET' and path.rsplit('/', 1)[-1] in (STATE.get('claim_sha') or {}):
        return {'sha': path.rsplit('/', 1)[-1], 'message': STATE['claim_sha'][path.rsplit('/', 1)[-1]],
                'commit': {'message': STATE['claim_sha'][path.rsplit('/', 1)[-1]]}}
    if '/commits/' in path and method == 'GET' and path.rsplit('/', 1)[-1] == STATE['merge']:
        # the merge commit has both parents, so the landing can prove what it did
        return {'sha': STATE['merge'], 'parents': [{'sha': STATE['main']}, {'sha': STATE['commit']}],
                'commit': {'tree': {'sha': 'f' * 40}, 'message': 'merge',
                           'verification': {'verified': True, 'reason': 'valid'}}}
    if '/commits/' in path and method == 'GET':
        sha = path.rsplit('/', 1)[-1]
        tree = 'b' * 40 if sha == STATE['main'] else 'f' * 40   # the round's commit must not have the base's tree
        return {'sha': sha, 'commit': {'tree': {'sha': tree}, 'message': 'stub',
                                       'verification': {'verified': True, 'reason': 'valid'}},
                'tree': {'sha': 'b' * 40},
                'files': [{'filename': p} for p in ((STATE.get('commit_files') or {}).get(sha) or [])]}
    if path.endswith('/pulls') and method == 'POST':
        return {'number': STATE['pr'], 'html_url': 'https://example.invalid/pull/1', 'state': 'open'}
    if '/pulls/' in path and '/merge' in path:
        return {'merged': True, 'sha': STATE['merge']}
    # Round 13210 (w12): a landing publishes its tag and dispatches the release after the merge, so the stand-in answers
    # those endpoints too. A stub that refused them would have turned every offline landing guard red for a reason the
    # round did not cause - the stub stands in for GitHub, and GitHub now gets asked for a tag.
    if '/contents/package.json' in path:
        import base64
        return {'content': base64.b64encode(json.dumps({'name': 'video-player',
                                                        'version': STATE.get('release_version') or '44.5.0'}).encode()).decode()}
    if '/git/ref/tags/' in path and method == 'GET':
        name = path.rsplit('/', 1)[-1]
        if name in (STATE.get('tags') or []):
            return {'ref': 'refs/tags/' + name, 'object': {'sha': 'a' * 40}}
        import urllib.error
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if path.endswith('/git/tags') and method == 'POST':
        STATE['tags'] = list(STATE.get('tags') or []) + [(body or {}).get('tag')]
        return {'sha': 'a' * 40}
    if '/actions/workflows/' in path and path.endswith('/dispatches'):
        return {}
    if '/pulls/' in path:
        return {'number': STATE['pr'], 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                'merged': True, 'merge_commit_sha': STATE['merge'],
                'head': {'sha': STATE['commit']}, 'base': {'sha': STATE['main']},
                'html_url': 'https://example.invalid/pull/1'}
    return {}


def _load_prior():
    """Carry the log forward across a re-exec.

    Round 12708 (w4): land.py re-execs itself after the commit when VP_LAND_REEXEC=1, so the merge and the tree read happen
    in a second process. A stub that started empty there answered "this commit carries nothing", and every offline landing
    guard went red for a reason that had nothing to do with the round it was checking.
    """
    path = calls_path()
    if not path or not os.path.exists(path):
        return
    try:
        with open(path, encoding='utf-8') as fh:
            prior = json.load(fh)
    except Exception:
        return
    if not isinstance(prior, list):
        return
    CALLS.extend(prior)
    tree = set(STATE.get('tree_paths') or [])
    for c in prior:
        if (c or {}).get('path') != '/graphql':
            continue
        changes = ((c.get('body') or {}).get('variables') or {}).get('input', {}).get('fileChanges') or {}
        tree |= set(a.get('path') for a in changes.get('additions') or [])
        tree -= set(d.get('path') for d in changes.get('deletions') or [])
        STATE.setdefault('commit_files', {})[STATE['commit']] = sorted(tree)
    if tree:
        STATE['tree_paths'] = sorted(tree)


_load_prior()
