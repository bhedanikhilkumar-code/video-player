#!/usr/bin/env python3
"""Round 13293 (w9): a landing that merges publishes its tag, and a landing that cannot says so in the repo.

Two holes, both found in code after two lanes gave conflicting explanations for the same silence.

1. THE MISSING TAG. publish_release() is called on exactly one of the three merge paths in land.py - the finish path at the
   end of main(). The other two are in resume(): the branch that merges a pull request whose first finish was cut, and the
   branch that finds the pull request already merged. 13251 and 13257 both landed through --resume, which is why both merged
   with no tag, no dispatch, no error and no skip line: the call is not on the path they took. Nothing to do with who wrote
   package.json, and nothing to do with a stale copy - the tag code is in the tree at both of their bases.

2. THE SIGNATURE. The tag land.py cuts is annotated and unsigned, because a comment in the code asserts no lane box carries
   a signing key. That is false: the lane boxes carry /home/sandbox/.ssh/id_ed25519_signing, git is configured to sign with
   it, and commits signed there read Verified at GitHub. A signed tag is the rule; the unsigned allowance in
   release-version.mjs exists only for the premise that turned out to be wrong. So the tag is signed when a key is there, and
   only falls back to the unsigned API tag when it is not.

And the record: a landing that merges and cannot tag writes the version and the merge into rounds/needs-tag.md, in the
repository, so the gap is enumerable from the repo instead of reconstructed from reports.
"""
import re
import sys

PATH = 'scripts/land.py'
s = open(PATH, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d matches)' % (why, s.count(old)))
    s = s.replace(old, new)


# 1. The signed-tag path, and the record, next to the tag helpers.
must(
    "def publish_release(tok, merge_sha):",
    '''NEEDS_TAG = 'rounds/needs-tag.md'
NEEDS_TAG_HEAD = ('# Versions a landing merged without a tag\\n\\n'
                  'A row here is a merge whose version nothing named: the landing could not publish its tag. The tag is\\n'
                  'cut later from this file rather than reconstructed from reports.\\n\\n'
                  '| tag | version | merge | why | day |\\n| --- | --- | --- | --- | --- |\\n')


def signed_tag_push(tag, merge_sha, tok, root):
    """Sign the tag in this clone and push the ref, or return False and leave nothing behind.

    Round 13293 (w9): a signed tag is the rule and this box can make one - git is configured with an ssh signing key, and the
    commits it signs read Verified at GitHub. The API cannot sign, so the signing path is a local `git tag -s` and a push;
    the token comes from the same file every other call uses. Anything that goes wrong here (no key, no config, a push
    refused) returns False and the caller falls back to the unsigned API tag, so a box without a key lands exactly as before.
    """
    if API_STUB:
        # A stubbed landing has no network by design: signing pushes a ref, and a guard must never reach GitHub.
        return False
    key = subprocess.run(['git', '-C', root, 'config', '--get', 'user.signingkey'],
                         capture_output=True, text=True).stdout.strip()
    if not key:
        return False
    key_path = key if os.path.isabs(key) else os.path.join(root, key)
    if not (os.path.exists(key_path) or os.path.exists(os.path.expanduser(key))):
        return False
    made = subprocess.run(['git', '-C', root, 'tag', '-s', tag, merge_sha, '-m',
                           'Round landing %s publishes %s' % (merge_sha[:8], tag)],
                          capture_output=True, text=True)
    if made.returncode != 0:
        print('land: the tag %s could not be signed here (%s), so it is cut unsigned'
              % (tag, (made.stderr or '').strip().splitlines()[-1][:160] if made.stderr else 'no reason given'))
        return False
    url = 'https://x-access-token:%s@github.com/%s.git' % (tok, REPO)
    pushed = subprocess.run(['git', '-C', root, 'push', url, 'refs/tags/' + tag],
                            capture_output=True, text=True)
    if pushed.returncode != 0:
        subprocess.run(['git', '-C', root, 'tag', '-d', tag], capture_output=True, text=True)
        print('land: the signed tag %s could not be pushed (%s), so it is cut unsigned'
              % (tag, (pushed.stderr or '').strip().splitlines()[-1][:160] if pushed.stderr else 'no reason given'))
        return False
    return True


def record_needs_tag(tok, version, merge_sha, why):
    """Write the version this landing could not tag into the repository, not into a report.

    Round 13293 (w9): the gap this closes is not the missing tag itself but the silence - two landings merged with no tag and
    nothing anywhere in the repo said so, so the only record was a lane remembering. A row here is a merge whose version
    nothing names, and the backfill reads this file instead of walking the first-parent line from memory.
    """
    import base64
    row = '| %s | %s | %s | %s | %s |\\n' % (tag_name_for(version) or ('v' + str(version)), version, merge_sha[:8],
                                             (why or '').strip().replace('|', '/'), time.strftime('%Y-%m-%d', time.gmtime()))
    path = '/repos/%s/contents/%s' % (REPO, NEEDS_TAG)
    body = None
    try:
        cur = api('GET', path, tok=tok)
        raw = base64.b64decode((cur or {}).get('content') or '').decode('utf-8')
        sha = (cur or {}).get('sha')
        if merge_sha[:8] in raw:
            print('land: %s is already recorded in %s' % (merge_sha[:8], NEEDS_TAG))
            return
        body = {'message': 'Round landing %s records a version it could not tag' % merge_sha[:8],
                'content': base64.b64encode((raw + row).encode('utf-8')).decode('ascii'), 'branch': 'main', 'sha': sha}
    except urllib.error.HTTPError as e:
        if e.code != 404:
            print('land: could not read %s (http %s), so the version %s is only said here' % (NEEDS_TAG, e.code, version))
            return
        body = {'message': 'Round landing %s records a version it could not tag' % merge_sha[:8],
                'content': base64.b64encode((NEEDS_TAG_HEAD + row).encode('utf-8')).decode('ascii'), 'branch': 'main'}
    try:
        api('PUT', path, body, tok=tok)
    except urllib.error.HTTPError as e:
        print('land: could not write %s (http %s), so the version %s is only said here' % (NEEDS_TAG, e.code, version))
        return
    print('land: recorded %s (%s) in %s - it merged and nothing names it' % (version, merge_sha[:8], NEEDS_TAG))


def publish_release(tok, merge_sha):''',
    'the publish_release definition')

# 2. Sign when possible, fall back to the API, and record when neither works.
must(
    """    obj = api('POST', '/repos/%s/git/tags' % REPO,
              {'tag': tag, 'message': 'Round landing %s publishes %s' % (merge_sha[:8], tag),
               'object': merge_sha, 'type': 'commit'}, tok=tok)
    obj_sha = (obj or {}).get('sha')
    if not obj_sha:
        stop(7, 'GitHub returned no tag object for %s, so nothing was published' % tag)
    api('POST', '/repos/%s/git/refs' % REPO, {'ref': 'refs/tags/' + tag, 'sha': obj_sha}, tok=tok)
    back = api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok)
    if ((back or {}).get('object') or {}).get('sha') != obj_sha:
        stop(7, 'the tag %s does not read back as the object this landing made, so treat it as unpublished' % tag)
    print('land: published tag %s on %s, annotated and unsigned (no signing key on a lane box; release-version.mjs takes it '
          'only because that commit is Verified)' % (tag, merge_sha[:8]))""",
    """    root = os.environ.get('VP_REPO_DIR') or os.getcwd()
    if signed_tag_push(tag, merge_sha, tok, root):
        back = api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok)
        if not ((back or {}).get('object') or {}).get('sha'):
            record_needs_tag(tok, version, merge_sha, 'the signed tag %s did not read back' % tag)
            print('land: the signed tag %s did not read back, so the landing records it and carries on' % tag)
            return None
        print('land: published tag %s on %s, annotated and SIGNED with this box\\'s key' % (tag, merge_sha[:8]))
    else:
        try:
            obj = api('POST', '/repos/%s/git/tags' % REPO,
                      {'tag': tag, 'message': 'Round landing %s publishes %s' % (merge_sha[:8], tag),
                       'object': merge_sha, 'type': 'commit'}, tok=tok)
            obj_sha = (obj or {}).get('sha')
            if not obj_sha:
                record_needs_tag(tok, version, merge_sha, 'GitHub returned no tag object')
                print('land: GitHub returned no tag object for %s, so the landing records it and carries on' % tag)
                return None
            api('POST', '/repos/%s/git/refs' % REPO, {'ref': 'refs/tags/' + tag, 'sha': obj_sha}, tok=tok)
            back = api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok)
            if ((back or {}).get('object') or {}).get('sha') != obj_sha:
                record_needs_tag(tok, version, merge_sha, 'the unsigned tag did not read back')
                print('land: the tag %s does not read back as the object this landing made; recorded and carried on' % tag)
                return None
            print('land: published tag %s on %s, annotated and unsigned (this box has no signing key; release-version.mjs '
                  'takes it only because that commit is Verified)' % (tag, merge_sha[:8]))
        except urllib.error.HTTPError as e:
            record_needs_tag(tok, version, merge_sha, 'the tag could not be published (http %s)' % e.code)
            print('land: the tag %s could not be published (http %s); the version is recorded in %s and the landing carries '
                  'on' % (tag, e.code, NEEDS_TAG))
            return None""",
    'the unsigned tag path')

# 2b. The seam with 13309 and 13291: resume() has no file list, so the question is asked of the two commits.
must(
    '''    raw = (got or {}).get('content') or ''
    try:
        return (json.loads(base64.b64decode(raw).decode('utf-8')) or {}).get('version')
    except Exception:
        return None''',
    '''    raw = (got or {}).get('content') or ''
    try:
        return (json.loads(base64.b64decode(raw).decode('utf-8')) or {}).get('version')
    except Exception:
        return None


def merge_introduces_version(tok, merge_sha):
    """Whether this merge carries a version its first parent did not: the question a resume path can answer.

    Round 13293 (w9), on 13309 and 13291 landing the same afternoon: 13309 gates the finish path's release on
    declares_version(files), because a landing that does not bump carries the base's version and gets neither the check nor
    the release. resume() takes no file list, so asking the same question there means reading the two commits - the version
    in the merge against the version in its first parent. A merge that carries the parent's version introduced nothing, and
    publishing it would hit 13291's "already published" rule with the merge already on main: a landed round that reads as
    lost. When the answer cannot be read the tag is still owed, so this answers True.
    """
    mine = version_in_commit(tok, merge_sha)
    try:
        c = api('GET', '/repos/%s/commits/%s' % (REPO, merge_sha), tok=tok, quiet=True) or {}
    except Exception:
        c = {}
    parents = [p.get('sha') for p in (c.get('parents') or []) if (p or {}).get('sha')]
    if not mine or not parents:
        return True
    return mine != version_in_commit(tok, parents[0])


def publish_release_for_resume(tok, merge_sha):
    """The release a resumed landing owes, decided by the two commits instead of a file list resume() does not have.

    Round 13310 (w4) put the finish path's decision in maybe_publish_release(tok, merge_sha, files), because the call site
    had the name wrong and every landing died with NameError after its merge. This is the same decision on the two resume
    paths, where there is no file list to pass: a merge that carries the version its first parent already had introduced
    nothing, so it declares nothing and publishes nothing, and it says so instead of reaching 13291's published-version stop
    with its merge already on main. Everything after the decision is w4's function, so a resume gets whatever the finish
    path gets.
    """
    if not merge_introduces_version(tok, merge_sha):
        print('land: the merge %s carries the version its first parent already had, so it introduces no version and '
              'publishes none' % merge_sha[:8])
        return None
    return maybe_publish_release(tok, merge_sha, ['package.json'])''',
    'the version a merge introduces, read from the merge and its first parent')

# 3. The two resume paths merge without publishing. That is where 13251 and 13257 lost their tags.
must(
    """        clear_claims_after_resume(tok, title)
        drop_branch(tok, pull['head']['ref'], os.environ.get('VP_REPO_DIR') or os.getcwd())
        watch_pages(pages_on, tok)
        return""",
    """        clear_claims_after_resume(tok, title)
        drop_branch(tok, pull['head']['ref'], os.environ.get('VP_REPO_DIR') or os.getcwd())
        # Round 13293 (w9): a pull request that was already merged is a landing like any other, and it owes its tag. This
        # branch is the one a killed call leaves behind - the merge happened, the finish did not - so it is exactly where
        # a version is most likely to be left unnamed.
        if merge_sha:
            publish_release(tok, merge_sha)
            phase('release')
        watch_pages(pages_on, tok)
        return""",
    'the already-merged resume path')

must(
    """    drop_branch(tok, pull['head']['ref'], os.environ.get('VP_REPO_DIR') or os.getcwd())
    # Round 11138: a resumed landing owes the same Pages read as any other, and it was the second thing a killed call
    # left undone.
    watch_pages(merge['sha'], tok)""",
    """    drop_branch(tok, pull['head']['ref'], os.environ.get('VP_REPO_DIR') or os.getcwd())
    # Round 13293 (w9): a resumed landing owes the same tag and release as any other, and it was the FIRST thing a killed
    # call left undone - 13251 and 13257 merged here with no tag, no dispatch and no line saying so, because the finish
    # path's publish_release() was never on this route.
    publish_release(tok, merge['sha'])
    phase('release')
    # Round 11138: a resumed landing owes the same Pages read as any other, and it was the second thing a killed call
    # left undone.
    watch_pages(merge['sha'], tok)""",
    'the resumed merge path')

must(
    """        if merge_sha:
            publish_release(tok, merge_sha)
            phase('release')""",
    """        if merge_sha:
            publish_release_for_resume(tok, merge_sha)
            phase('release')""",
    'the already-merged resume path asks whether the merge introduced a version')

# 4. The comment that made the wrong decision for a reason, kept honest.
must(
    """    The tag is cut on the MERGE commit - the commit main carries - as an annotated tag object through the API, because a lane
    clone carries no credentials on its remote and a push cannot authenticate. It is unsigned: no lane box has a signing key,
    and a key made on the spot would still read unverified at GitHub. So release-version.mjs accepts an unsigned tag only when
    the commit it points at is Verified, which the landing proves before this runs, and refuses one on an unverified commit.""",
    """    The tag is cut on the MERGE commit - the commit main carries. It is signed when this box has a signing key (round 13293:
    the lane boxes do, and git is configured to use it), and otherwise cut as an annotated tag object through the API, because
    a clone with no credentials cannot push a ref. The unsigned fallback is still accepted by release-version.mjs only when the
    commit it points at is Verified, which the landing proves before this runs; it is a fallback now, not the rule. A landing
    that cannot tag at all records the version in rounds/needs-tag.md rather than finishing silently.""",
    'the docstring that asserts no lane box has a key')


must(
    """    publish_release(tok, merge['sha'])
    phase('release')""",
    """    publish_release_for_resume(tok, merge['sha'])
    phase('release')""",
    'the resumed merge path asks whether the merge introduced a version')

# 5. The stand-in has to be able to answer for a resumed landing and to refuse a tag, or a guard cannot drive either.
STUB_PATH = 'tests/fixtures/land-api-stub.py'
stub = open(STUB_PATH, encoding='utf-8').read()
if "'ref': 'probe-branch'" not in stub:
    old_pull = "                'head': {'sha': STATE['commit']}, 'base': {'sha': STATE['main']},"
    new_pull = ("                'head': {'sha': STATE['commit'], 'ref': 'probe-branch'}, 'base': {'sha': STATE['main']},")
    if stub.count(old_pull) != 1:
        sys.exit('apply: the stub pull object is not where this round expects it')
    stub = stub.replace(old_pull, new_pull, 1)
if 'VP_LAND_API_STUB_FAIL_TAGS' not in stub:
    old_tag = """    if path.endswith('/git/tags') and method == 'POST':
        STATE['tags'] = list(STATE.get('tags') or []) + [(body or {}).get('tag')]
        return {'sha': 'a' * 40}"""
    new_tag = """    if path.endswith('/git/tags') and method == 'POST':
        if os.environ.get('VP_LAND_API_STUB_FAIL_TAGS'):
            # Round 13293 (w9): a guard has to be able to show a landing that cannot publish its tag, because that is the
            # case the needs-tag record exists for.
            import urllib.error
            raise urllib.error.HTTPError(path, 403, 'Resource not accessible by integration', {}, None)
        STATE['tags'] = list(STATE.get('tags') or []) + [(body or {}).get('tag')]
        return {'sha': 'a' * 40}"""
    if stub.count(old_tag) != 1:
        sys.exit('apply: the stub tag handler is not where this round expects it')
    stub = stub.replace(old_tag, new_tag, 1)
if 'STATE_PATH_SUFFIX' not in stub:
    old_calls = """def calls_path():
    return os.environ.get('VP_LAND_API_STUB_LOG') or ''"""
    new_calls = """def calls_path():
    return os.environ.get('VP_LAND_API_STUB_LOG') or ''


# Round 13293 (w9): the tags this stub has been asked for have to survive land.py's re-exec, or a landing that published
# its tag reads back as "no such tag" in the second process and the guard measures the stub instead of the landing.
STATE_PATH_SUFFIX = '.state'


def state_path():
    base = calls_path()
    return (base + STATE_PATH_SUFFIX) if base else ''"""
    if stub.count(old_calls) != 1:
        sys.exit('apply: the stub calls_path is not where this round expects it')
    stub = stub.replace(old_calls, new_calls, 1)

    old_save = """    CALLS.append({'method': method, 'path': path, 'body': body})
    log = calls_path()"""
    new_save = """    CALLS.append({'method': method, 'path': path, 'body': body})
    log = calls_path()
    sp = state_path()
    if sp:
        try:
            with open(sp, 'w', encoding='utf-8') as fh:
                json.dump({'tags': STATE.get('tags') or []}, fh)
        except Exception:
            pass"""
    if stub.count(old_save) != 1:
        sys.exit('apply: the stub call recorder is not where this round expects it')
    stub = stub.replace(old_save, new_save, 1)

    old_load = """    path = calls_path()
    if not path or not os.path.exists(path):
        return"""
    new_load = """    sp = state_path()
    if sp and os.path.exists(sp):
        try:
            with open(sp, encoding='utf-8') as fh:
                STATE['tags'] = (json.load(fh) or {}).get('tags') or []
        except Exception:
            pass
    path = calls_path()
    if not path or not os.path.exists(path):
        return"""
    if stub.count(old_load) != 1:
        sys.exit('apply: the stub _load_prior is not where this round expects it')
    stub = stub.replace(old_load, new_load, 1)
if 'EARLY_TAG_READ' not in stub:
    old_head = """    if '/matching-refs/' in path:"""
    new_head = """    # Round 13293 (w9): EARLY_TAG_READ - a tag ref is read before the generic '/git/ref/' branch, which answers 404 for
    # every ref that is not a branch head. A landing that published its tag then read it back was told "no such tag" and
    # recorded a version it had in fact published.
    if '/git/ref/tags/' in path and method == 'GET':
        name = path.rsplit('/', 1)[-1]
        if name in (STATE.get('tags') or []):
            return {'ref': 'refs/tags/' + name, 'object': {'sha': 'a' * 40}}
        import urllib.error
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if '/matching-refs/' in path:"""
    if stub.count(old_head) != 1:
        sys.exit('apply: the stub api head is not where this round expects it')
    stub = stub.replace(old_head, new_head, 1)
if 'VP_LAND_API_STUB_PR_OPEN' not in stub:
    old_pull = """    if '/pulls/' in path:
        return {'number': STATE['pr'], 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                'merged': True, 'merge_commit_sha': STATE['merge'],"""
    new_pull = """    if '/pulls/' in path:
        # Round 13293 (w9): a guard has to be able to drive BOTH resume branches - the pull request already merged, and the
        # one still open that this call merges. They are two different paths through resume() and only one of them was ever
        # covered.
        if os.environ.get('VP_LAND_API_STUB_PR_OPEN'):
            return {'number': STATE['pr'], 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                    'merged': False, 'merge_commit_sha': None,
                    'head': {'sha': STATE['commit'], 'ref': 'probe-branch'}, 'base': {'sha': STATE['main']},
                    'html_url': 'https://example.invalid/pull/1'}
        return {'number': STATE['pr'], 'state': 'open', 'mergeable': True, 'mergeable_state': 'clean',
                'merged': True, 'merge_commit_sha': STATE['merge'],"""
    if stub.count(old_pull) != 1:
        sys.exit('apply: the stub pull answer is not where this round expects it')
    stub = stub.replace(old_pull, new_pull, 1)
if 'VP_LAND_API_STUB_SAME_VERSION' not in stub:
    old_pkg = """    if '/contents/package.json' in path:
        import base64
        return {'content': base64.b64encode(json.dumps({'name': 'video-player',
                                                        'version': STATE.get('release_version') or '44.5.0'}).encode()).decode()}"""
    new_pkg = """    if '/contents/package.json' in path:
        # Round 13293 (w9), on 13309 and 13291 landing together: a resumed landing decides whether it owes a tag by
        # comparing the version in the merge with the version in its first parent, so the stand-in has to answer per ref.
        # The merge carries a version the base does not, unless VP_LAND_API_STUB_SAME_VERSION says it carries the base's
        # own - the repair round that must publish nothing.
        import base64
        ref = path.split('ref=', 1)[1].split('&')[0] if 'ref=' in path else ''
        released = STATE.get('release_version') or '44.5.0'
        carried = (STATE.get('base_version') or '44.4.0') if not os.environ.get('VP_LAND_API_STUB_SAME_VERSION') else released
        version = carried if ref == STATE['main'] else released
        return {'content': base64.b64encode(json.dumps({'name': 'video-player', 'version': version}).encode()).decode()}"""
    if stub.count(old_pkg) != 1:
        sys.exit('apply: the stub package.json answer is not where this round expects it')
    stub = stub.replace(old_pkg, new_pkg, 1)
    old_init = """         'claims': json.loads(os.environ.get('VP_LAND_API_STUB_CLAIMS') or '{}')}"""
    new_init = """         'claims': json.loads(os.environ.get('VP_LAND_API_STUB_CLAIMS') or '{}'),
         # Round 13293 (w9): tags already on origin, so a guard can show the landing that would cut a published version
         # twice - the stop 13291 added, which a resume path must never reach with its merge already on main.
         'tags': [t for t in (os.environ.get('VP_LAND_API_STUB_TAGS') or '').split(',') if t]}"""
    if stub.count(old_init) != 1:
        sys.exit('apply: the stub STATE is not where this round expects it')
    stub = stub.replace(old_init, new_init, 1)
open(STUB_PATH, 'w', encoding='utf-8').write(stub)
print('apply: the stand-in answers a resumed landing and can refuse a tag on request')


NOTE_PATH = 'docs/lane-notes/launching.md'
NOTE_HEAD = '## Round 13293 (w9): every merge path publishes its tag, the tag is signed when this box can sign, and a landing that cannot tag says so in the repo'
NOTE_TEXT = NOTE_HEAD + """

Two landings merged today with no tag, no dispatch, no error and no skip line: 13251 (47.1.0) and 13257 (47.2.0). Both lanes
offered a cause and neither was right. w6 thought the tag step lived inside the branch where land.py writes the version, so a
prep that wrote its own version would skip it. The downloader thought its worktree copy of land.py predated the round. The code
says neither: the tag code is in the tree at both bases (RELEASE_WORKFLOW appears four times in each), and publish_release() is
called on exactly one of the **three** merge paths in land.py - the finish path at the end of main().

The other two paths are in resume(): the branch that merges a pull request whose first finish was cut before the merge, and the
branch that finds the pull request already merged. That is the route a busy or interrupted landing takes, and it is the route
that had no tag. The resume path even printed what it thought it owed - "the two things it left: delete the branch and read the
Pages check" - and a tag was not one of them.

| path | where | tagged before this round | tagged now |
| --- | --- | --- | --- |
| finish, merge in this call | main(), after the proof | yes | yes |
| resume, merge now | resume(), after the proof | **no** | yes |
| resume, already merged | resume(), first branch | **no** | yes |

The signature. The tag was cut through the API as an annotated tag object, unsigned, because a comment in publish_release()
asserted that no lane box carries a signing key. That premise is false: the lane boxes carry
/home/sandbox/.ssh/id_ed25519_signing, git is configured to sign with it, and the commits signed there read Verified at
GitHub. So the tag is signed when the box has a key - `git tag -s` then a push of that one ref with the same token every
other call uses - and only falls back to the unsigned API tag when it does not. release-version.mjs still accepts the
unsigned fallback on a Verified commit; that allowance is a fallback now, not the rule, and whether it should go back to
requiring a signature is a question for the round that can prove every box signs.

The record. A landing that merges and still cannot publish its tag writes the version and the merge into rounds/needs-tag.md,
as a commit to the repository. The point is not the missing tag but the silence: two landings merged unnamed and the only
record was a lane remembering. A row there is enumerable from the repo, and it is what the backfill reads.

The guard drives the route that lost the tags: a pull request the stand-in says is already merged, finished with --resume,
must publish the tag for the version its merge carries and dispatch the release; and with the stand-in refusing the tag, the
same landing must commit the row to rounds/needs-tag.md. Red on the base with the resume line quoted, green after.

The seam this round had to be rebuilt for. 13309 (w4) landed the same afternoon and gated the finish path's release on
declares_version(files): a landing that does not bump carries the base's version and gets neither the version check nor the
release. A resume path has no file list to ask that of, and the first build of this round published unconditionally there -
so a resumed repair round would have called publish_release with the base's version and stopped on 13291's "the tag is
already on origin, so this merge cannot publish it", with the merge already on main. Two changes, each correct alone, wrong
together. The resume paths now ask the question 13309 asks, from the two commits instead of a file list: a merge that
carries the version its first parent already had introduces nothing and publishes nothing, and says so in a line.
"""
try:
    note = open(NOTE_PATH, encoding='utf-8').read()
except Exception:
    note = ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'a', encoding='utf-8').write(('' if not note else '\n') + NOTE_TEXT)

sections = sum(1 for line in open(NOTE_PATH, encoding='utf-8') if line.startswith('## '))
idx = 'docs/lane-notes.md'
lines = open(idx, encoding='utf-8').read().split('\n')
for i, line in enumerate(lines):
    if 'lane-notes/launching.md' in line:
        parts = line.split('|')
        old_count = parts[2].strip()
        if old_count != str(sections):
            parts[2] = ' %d ' % sections
            lines[i] = '|'.join(parts)
            print('apply: index row for launching.md %s -> %d' % (old_count, sections))
        break
else:
    sys.exit('apply: the index row for launching.md is not in docs/lane-notes.md')
open(idx, 'w', encoding='utf-8').write('\n'.join(lines))

num = 'rounds/NUMBERS.md'
line = '| 13293 | w9 | 2026-12-22 | Round 13293 (w9): every merge path publishes its tag, signed when the box can sign, and a landing that cannot tag records it |\n'
cur = open(num, encoding='utf-8').read()
if line not in cur:
    open(num, 'a', encoding='utf-8').write(line)
print('apply: note, index row and ledger written')
# 6. The guard that drives this resume path has to answer the endpoints the tag step asks for, and assert that step.
# It is a shared fixture: its stand-in was written before a resume owed a tag, so on this round's tree it stopped with
# "the merge carries no package.json version". Its own assertions stay; the two that follow are new.
GUARD = 'tests/round11138-a-resume-finishes-a-merged-landing.test.cjs'
g = open(GUARD, encoding='utf-8').read()
if 'signed_tag_push = lambda' not in g:
    G_HEAD_OLD = '''// Driven against a stand-in API, the way round 8585 drives the release: the pull request comes back already merged, so the
// resume has to recognise that state and finish the two steps rather than try to merge again.'''
    G_HEAD_NEW = '''// Driven against a stand-in API, the way round 8585 drives the release: the pull request comes back already merged, so the
// resume has to recognise that state and finish the steps rather than try to merge again. Round 13293 (w9) added the third
// step - the tag and its release - to this path, so the stand-in answers those endpoints and the guard asserts them too.'''
    G_API_OLD = '''calls = []
def fake_api'''
    G_API_NEW = '''calls = []
tags = []
def fake_api'''
    G_STUB_OLD = """    if '/check-runs' in path:
        return {'check_runs': [{'name': 'Pages', 'status': 'completed', 'conclusion': 'success'}]}
    if method == 'DELETE':
        return {}
    return {}
m.api = fake_api
m.token = lambda: 'tok'"""
    G_STUB_NEW = """    if '/check-runs' in path:
        return {'check_runs': [{'name': 'Pages', 'status': 'completed', 'conclusion': 'success'}]}
    # Round 13293 (w9): a resume owes its tag and its release as well, because 13251 and 13257 merged through this path
    # with no tag at all. The stand-in answers the endpoints that step asks for, and stands in for the signing key by
    # saying there is none, so the landing takes the unsigned API path this guard can see.
    if '/contents/package.json' in path:
        import base64
        return {'content': base64.b64encode(json.dumps({'name': 'video-player', 'version': '44.5.0'}).encode()).decode()}
    if '/git/ref/tags/' in path:
        name = path.rsplit('/', 1)[-1]
        if name in tags:
            return {'ref': 'refs/tags/' + name, 'object': {'sha': 'a' * 40}}
        import urllib.error
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if path.endswith('/git/tags') and method == 'POST':
        tags.append((body or {}).get('tag'))
        return {'sha': 'a' * 40}
    if method == 'POST':
        return {}
    if method == 'DELETE':
        return {}
    return {}
m.api = fake_api
m.token = lambda: 'tok'
m.signed_tag_push = lambda *a, **k: False"""
    G_ASSERT_OLD = '''assert.ok(r.calls.some(([, p]) => p.includes('/commits/feedface') && p.includes('check-runs')),
  'and reads the Pages check on the merge: ' + JSON.stringify(r.calls));'''
    G_ASSERT_NEW = '''assert.ok(r.calls.some(([, p]) => p.includes('/commits/feedface') && p.includes('check-runs')),
  'and reads the Pages check on the merge: ' + JSON.stringify(r.calls));

// Round 13293 (w9): the third thing a killed call leaves undone, and the one nobody noticed for two landings - the tag.
assert.ok(r.calls.some(([method, p]) => method === 'POST' && p.endsWith('/git/tags')),
  'and publishes the tag the merge carries: ' + JSON.stringify(r.calls));
assert.ok(r.calls.some(([, p]) => p.endsWith('/dispatches')),
  'and dispatches the release for it: ' + JSON.stringify(r.calls));'''
    for old, new, why in ((G_HEAD_OLD, G_HEAD_NEW, 'the guard header'),
                          (G_API_OLD, G_API_NEW, 'the guard call recorder'),
                          (G_STUB_OLD, G_STUB_NEW, 'the guard stand-in'),
                          (G_ASSERT_OLD, G_ASSERT_NEW, 'the guard assertions')):
        if g.count(old) != 1:
            sys.exit('apply: %s is not where this round expects it (%d matches)' % (why, g.count(old)))
        g = g.replace(old, new, 1)
    open(GUARD, 'w', encoding='utf-8').write(g)
    print('apply: the resume guard answers the tag endpoints and asserts the tag and its release')

open(PATH, 'w', encoding='utf-8').write(s)
print('apply: scripts/land.py carries the tag on every merge path, signs when it can, and records what it cannot tag')
