"""A stand-in GitHub API for guards that drive a whole landing.

Round TBD (worker 4). land.py uses this module instead of its HTTP calls when VP_LAND_API_STUB names it, so a guard can drive
prep, row, commit, pull request, merge and finish without the repository token. It answers the endpoints a landing uses and
records every call, so a guard can assert what the landing did rather than what it printed.
"""
import json
import os
import urllib.error

CALLS = []
STATE = {'main': os.environ.get('VP_LAND_API_STUB_MAIN') or 'a' * 40, 'commit': 'd' * 40, 'merge': 'c' * 40, 'pr': 1,
         'claims': json.loads(os.environ.get('VP_LAND_API_STUB_CLAIMS') or '{}'),
         # Round 13293 (w9): tags already on origin, so a guard can show the landing that would cut a published version
         # twice - the stop 13291 added, which a resume path must never reach with its merge already on main.
         'tags': [t for t in (os.environ.get('VP_LAND_API_STUB_TAGS') or '').split(',') if t]}


ADVANCE = os.environ.get('VP_LAND_API_STUB_MAIN_ADVANCE') or ''
ADVANCE_AFTER = int(os.environ.get('VP_LAND_API_STUB_MAIN_ADVANCE_AFTER') or '1')
MAIN_READS = [0]


def main_sha():
    """origin/main as this call sees it, which can move: a guard needs a landing that is running when main moves."""
    if not ADVANCE:
        return STATE['main']
    MAIN_READS[0] += 1
    return ADVANCE if MAIN_READS[0] > ADVANCE_AFTER else STATE['main']


def rate_limit_answer():
    """The /rate_limit body, from VP_LAND_STUB_RATE - round 13637 (w4).

    A guard stages a spent budget with VP_LAND_STUB_RATE='{"remaining":0,"reset":<epoch>}'. Absent, the answer is a healthy
    allowance, so a landing driven by an existing guard behaves exactly as it did before this endpoint existed.
    """
    try:
        staged = json.loads(os.environ.get('VP_LAND_STUB_RATE') or '{}')
    except ValueError:
        staged = {}
    return {'resources': {'core': {'limit': 5000,
                                   'remaining': staged.get('remaining', 5000),
                                   'reset': staged.get('reset', 0)}}}


def calls_path():
    return os.environ.get('VP_LAND_API_STUB_LOG') or ''


# Round 13293 (w9): the tags this stub has been asked for have to survive land.py's re-exec, or a landing that published
# its tag reads back as "no such tag" in the second process and the guard measures the stub instead of the landing.
STATE_PATH_SUFFIX = '.state'


def state_path():
    base = calls_path()
    return (base + STATE_PATH_SUFFIX) if base else ''


def api(method, path, body=None, tok=None):
    CALLS.append({'method': method, 'path': path, 'body': body})
    log = calls_path()
    sp = state_path()
    if sp:
        try:
            with open(sp, 'w', encoding='utf-8') as fh:
                json.dump({'tags': STATE.get('tags') or []}, fh)
        except Exception:
            pass
    if log:
        with open(log, 'w', encoding='utf-8') as fh:
            json.dump(CALLS, fh)
    # Round 13293 (w9): EARLY_TAG_READ - a tag ref is read before the generic '/git/ref/' branch, which answers 404 for
    # every ref that is not a branch head. A landing that published its tag then read it back was told "no such tag" and
    # recorded a version it had in fact published.
    if '/git/ref/tags/' in path and method == 'GET':
        name = path.rsplit('/', 1)[-1]
        if name in (STATE.get('tags') or []):
            return {'ref': 'refs/tags/' + name, 'object': {'sha': 'a' * 40}}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if '/matching-refs/' in path:
        # Round 12708 (w4): a guard that drives --claim has to see the claims that already exist. The claim refs come from
        # VP_LAND_API_STUB_CLAIMS, {number: message}, so a guard can stage "w4 already holds this number" without a network.
        if path.rstrip('/').endswith('versions'):
            # Round w13: a version another lane holds, so a guard can stage the shape that makes a duplicate. VP_LAND_API_STUB_VERSION_REFS_AFTER
            # answers it only from that read on: the landing asks this question at allocation and again at main()'s settle, so a claim
            # staged from the first read is simply stepped past and no collision ever reaches the commit.
            _staged = [x for x in (os.environ.get('VP_LAND_API_STUB_VERSION_REFS') or '').split(',') if x]
            STATE['versions_reads'] = STATE.get('versions_reads', 0) + 1
            _reads = os.environ.get('VP_STUB_READS')
            if _reads:
                try:
                    with open(_reads, 'a', encoding='utf-8') as _fh:
                        _fh.write('%d\n' % STATE['versions_reads'])
                except OSError:
                    pass
            _after = int(os.environ.get('VP_LAND_API_STUB_VERSION_REFS_AFTER') or '0')
            if _staged and _after and STATE['versions_reads'] < _after:
                _staged = []
            return [{'ref': 'refs/versions/' + v, 'object': {'sha': 'd' * 40}} for v in _staged]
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
        return {'object': {'sha': main_sha()}}
    if '/git/ref/' in path and method == 'GET':
        if path.endswith('/heads/main'):
            return {'object': {'sha': main_sha()}}
        # Round w13, from the 12708 guard going red at 16299 and nowhere before it: the landing creates refs/versions/<v> and reads
        # it back, and this stand-in answered 404 for every ref that is not a branch head - so "the merge carries the version it
        # holds" saw no claim, took the rebuild path, and the 404 escaped the merge block as "the merge call failed (http 404)".
        # A ref this run created is a ref that exists: the call log is the memory, because each API call is its own process.
        _name = path.split('/git/ref/', 1)[1]
        for _c in CALLS:
            if (_c.get('method') or '') == 'POST' and (_c.get('path') or '').endswith('/git/refs'):
                if ((_c.get('body') or {}).get('ref') or '') == 'refs/' + _name:
                    return {'object': {'sha': 'e' * 40}, 'ref': 'refs/' + _name}
        # Round w13: the lock, held when the guard says so - otherwise nobody holds it and the landing takes it.
        if path.endswith('/git/ref/locks/land') and (os.environ.get('VP_LAND_API_STUB_LOCK') or ''):
            return {'object': {'sha': 'e' * 40}, 'ref': 'refs/locks/land'}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if path.endswith('/git/refs') and method == 'POST':
        # a claim that already exists answers the way GitHub does, so the caller takes the "already held" branch
        ref = (body or {}).get('ref') or ''
        if ref == 'refs/locks/land' and (os.environ.get('VP_LAND_API_STUB_LOCK') or ''):
            # Round w13: the lock is held, and GitHub answers a create on an existing ref with 422 - the landing then waits
            # and, with no budget left, gives up. Without this the stand-in said the lock was held and then let it be taken.
            raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)
        if ref.startswith('refs/claims/') and ref.rsplit('/', 1)[-1] in (STATE.get('claims') or {}):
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
    if '/commits/' in path and method == 'GET' and path.rsplit('/', 1)[-1] == 'e' * 40 and (os.environ.get('VP_LAND_API_STUB_LOCK') or ''):
        # the landing lock, held by a lane the guard names - the case a landing gives up on
        # the landing reads the lock's age from the commit's committer date, so the answer has to carry one - a lock
        # with no date read as a crash, not as a lock
        _held = __import__('datetime').datetime.now(__import__('datetime').timezone.utc)
        return {'sha': 'e' * 40, 'message': 'landing lock taken by %s' % os.environ['VP_LAND_API_STUB_LOCK'],
                'committer': {'date': _held.strftime('%Y-%m-%dT%H:%M:%SZ')},
                'commit': {'tree': {'sha': 'b' * 40}, 'message': 'landing lock taken by %s'
                           % os.environ['VP_LAND_API_STUB_LOCK']}}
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
        # Round 14846 (w13): a guard that proves the retry path needs a stub that can lose one merge. The marker is a FILE,
        # because each API call runs this script as its own process: a flag in STATE lives for one call, and every merge would
        # be lost - a landing that never retries.
        # Round 16470 (w13), from main and w5's 16388: a guard that proves the ask-again schedule needs the stand-in to lose MORE
        # than one merge - the landing is asked again on each refusal, and the question is how many refusals it survives before it
        # gives the round back. The counter is a file because each API call is its own process.
        _times = os.environ.get('VP_LAND_API_STUB_CONFLICT_TIMES')
        if _times:
            import io as _io
            _counter = (os.environ.get('VP_LAND_API_STUB_CONFLICT_COUNTER')
                        or (os.environ.get('VP_LAND_API_STUB_CONFLICT_ONCE') or os.path.join(os.environ.get('TMPDIR') or '/tmp', 'vp-stub-lost-merges'))) + '.count'
            _n = int(_io.open(_counter).read().strip() or '0') if os.path.exists(_counter) else 0
            if _n < int(_times):
                with _io.open(_counter, 'w') as _fh:
                    _fh.write(str(_n + 1))
                raise urllib.error.HTTPError(path, 405, 'Base branch was modified. Review and try the merge again.', {}, None)
        _once = os.environ.get('VP_LAND_API_STUB_CONFLICT_ONCE')
        if _once and not os.path.exists(_once):
            import io as _io
            with _io.open(_once, 'w') as _fh:
                _fh.write('lost one merge\n')
            raise urllib.error.HTTPError(path, 405, 'Base branch was modified. Review and try the merge again.', {}, None)
        return {'merged': True, 'sha': STATE['merge']}
    # Round 13210 (w12): a landing publishes its tag and dispatches the release after the merge, so the stand-in answers
    # those endpoints too. A stub that refused them would have turned every offline landing guard red for a reason the
    # round did not cause - the stub stands in for GitHub, and GitHub now gets asked for a tag.
    if '/contents/package.json' in path:
        # Round 13293 (w9), on 13309 and 13291 landing together: a resumed landing decides whether it owes a tag by
        # comparing the version in the merge with the version in its first parent, so the stand-in has to answer per ref.
        # The merge carries a version the base does not, unless VP_LAND_API_STUB_SAME_VERSION says it carries the base's
        # own - the repair round that must publish nothing.
        import base64
        ref = path.split('ref=', 1)[1].split('&')[0] if 'ref=' in path else ''
        released = STATE.get('release_version') or '44.5.0'
        # Round 16181 (w14): a guard whose fixture carries its own version was answered 44.4.0 here, so the
        # landing refused it as a duplicate of a version main already carries. The base version is the
        # guard's to state; with none stated the stand-in answers what it always did.
        carried = (os.environ.get('VP_LAND_API_STUB_BASE_VERSION') or STATE.get('base_version') or '44.4.0') if not os.environ.get('VP_LAND_API_STUB_SAME_VERSION') else released
        # Round w13: the version the MERGE carries is the guard's to state - a stack whose rounds bump to 36.3.0 must not be
        # answered 44.5.0 on its own merge, or 16299's check reads a landing that cannot make its merge carry its version.
        version = carried if ref == STATE['main'] else (os.environ.get('VP_LAND_API_STUB_MERGE_VERSION') or released)
        return {'content': base64.b64encode(json.dumps({'name': 'video-player', 'version': version}).encode()).decode()}
    if '/git/ref/tags/' in path and method == 'GET':
        name = path.rsplit('/', 1)[-1]
        if name in (STATE.get('tags') or []):
            return {'ref': 'refs/tags/' + name, 'object': {'sha': 'a' * 40}}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if path.endswith('/git/tags') and method == 'POST':
        if os.environ.get('VP_LAND_API_STUB_FAIL_TAGS'):
            # Round 13293 (w9): a guard has to be able to show a landing that cannot publish its tag, because that is the
            # case the needs-tag record exists for.
            raise urllib.error.HTTPError(path, 403, 'Resource not accessible by integration', {}, None)
        STATE['tags'] = list(STATE.get('tags') or []) + [(body or {}).get('tag')]
        return {'sha': 'a' * 40}
    if '/actions/workflows/' in path and path.endswith('/dispatches'):
        return {}
    if '/pulls/' in path and path.endswith('/update-branch') and method == 'PUT':
        # Round 16543 (w13): the pull request's own update-branch, so a guard can drive a landing whose base moved under it.
        STATE['updated_branch'] = True
        return {'message': 'Updating pull request branch.'}
    if '/pulls/' in path:
        # Round 13293 (w9): a guard has to be able to drive BOTH resume branches - the pull request already merged, and the
        # one still open that this call merges. They are two different paths through resume() and only one of them was ever
        # covered.
        if os.environ.get('VP_LAND_API_STUB_PR_OPEN'):
            return {'number': STATE['pr'], 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                    'merged': False, 'merge_commit_sha': None,
                    'head': {'sha': STATE['commit'], 'ref': 'probe-branch'}, 'base': {'sha': STATE['main']},
                    'html_url': 'https://example.invalid/pull/1'}
        return {'number': STATE['pr'], 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                'merged': True, 'merge_commit_sha': STATE['merge'],
                'head': {'sha': STATE['commit'], 'ref': 'probe-branch'}, 'base': {'sha': STATE['main']},
                'html_url': 'https://example.invalid/pull/1'}
    if '/rate_limit' in path and method == 'GET':
        return rate_limit_answer()
    return {}


def _load_prior():
    """Carry the log forward across a re-exec.

    Round 12708 (w4): land.py re-execs itself after the commit when VP_LAND_REEXEC=1, so the merge and the tree read happen
    in a second process. A stub that started empty there answered "this commit carries nothing", and every offline landing
    guard went red for a reason that had nothing to do with the round it was checking.
    """
    sp = state_path()
    if sp and os.path.exists(sp):
        try:
            with open(sp, encoding='utf-8') as fh:
                STATE['tags'] = (json.load(fh) or {}).get('tags') or []
        except Exception:
            pass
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
