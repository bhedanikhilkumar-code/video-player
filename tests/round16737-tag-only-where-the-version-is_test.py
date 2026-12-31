"""Round 16737 (w4): a tag is cut only where the merge carries the version the landing was given.

w19's six landings tonight - 460.3, 486.6, 492.1, 496.8, 509.8, 510.5 - each merged with a version another lane had claimed,
because the version written into the tree was the base's rather than the landing's. publish_release then cut a tag for whatever
the merge said, so a round's own version never got a tag or a Release and another lane's version was tagged twice.

Two cases, driven through land.py's own publish_release with its api() and its neighbours stubbed:
  A  the merge carries the version this landing was given: the tag is cut, as before
  B  the merge carries another version: no tag is cut, a row is recorded, and the landing says so
"""
import importlib.util, io, json, os, sys, urllib.error, contextlib, base64

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

fails = []


def want(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond:
        fails.append(msg)


MERGE = 'a' * 40


def drive(merge_version, claimed):
    calls, rows = [], []
    state = {'published': False}

    def fake_api(method, path, body=None, tok=None, quiet=False, **kw):
        calls.append((method, path))
        if method == 'GET' and '/contents/package.json' in path:
            return {'content': base64.b64encode(json.dumps({'name': 'vp', 'version': merge_version}).encode()).decode(),
                    'sha': 'b' * 40}
        if method == 'GET' and '/git/ref/tags/' in path:
            # absent until this landing publishes it, then it reads back as the object that was written
            if state['published']:
                return {'object': {'sha': 'c' * 40}}
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        if method == 'POST' and path.endswith('/git/tags'):
            return {'sha': 'c' * 40}
        if method == 'POST' and path.endswith('/git/refs'):
            state['published'] = True
            return {}
        if method == 'GET' and '/git/tags/' in path:
            # the read-back the landing does after it writes the tag object: it compares this with the object it made
            return {'object': {'sha': 'c' * 40}}
        return {}

    land.api = fake_api
    land.record_needs_tag = lambda tok, version, sha, why, lane=None, number=None: rows.append((version, why))
    land.tag_introduces_version_rule = lambda: False
    land.release_exists = lambda tok, tag: True
    land.dispatch_release_workflow = lambda tok, tag: None
    land.signed_tag_push = lambda tag, sha, tok, root: False
    land.full_commit_sha = lambda tok, sha: sha
    land._CLAIMED_VERSION = claimed
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            got = land.publish_release('probe', MERGE)
    except SystemExit as e:
        got = 'STOP %s' % e.code
    return got, out.getvalue(), calls, rows


# A: the merge carries the version the landing was given - the tag is cut
got, out, calls, rows = drive('236.5.0', 'v236.5')
tag_writes = [c for c in calls if c[0] == 'POST' and (c[1].endswith('/git/tags') or c[1].endswith('/git/refs'))]
want(got == 'v236.5', 'A: the tag is cut for the version the merge carries (' + str(got) + ')')
want(len(tag_writes) >= 1, 'A: a tag object and its ref are written (' + str(len(tag_writes)) + ' writes)')
want(not rows, 'A: and nothing is recorded as owing a tag')

# B: the merge carries another lane's version - no tag, a row, and a line that says so
got, out, calls, rows = drive('460.3.0', 'v509.8')
tag_writes = [c for c in calls if c[0] == 'POST' and (c[1].endswith('/git/tags') or c[1].endswith('/git/refs'))]
want(got is None, 'B: no tag is cut when the merge carries another version (' + str(got) + ')')
want(not tag_writes, 'B: nothing is written as a tag (' + str(len(tag_writes)) + ' writes)')
want(len(rows) == 1, 'B: the version is recorded for the backfill (' + str(len(rows)) + ' rows)')
if rows:
    want('460.3.0' in rows[0][1] and 'v509.8' in rows[0][1],
         'B: and the row names both versions: ' + rows[0][1][:140])
want('MERGED-NOT-TAGGED' in out, 'B: the landing says the merge stands and the tag belongs to another merge')

print('PASS a tag is cut only where the merge carries the version the landing was given')
sys.exit(1 if fails else 0)
