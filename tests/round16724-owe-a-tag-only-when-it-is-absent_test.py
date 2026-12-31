"""Round 16724 (w4): a version is not recorded as owing a tag when its tag is on origin.

Every caller of land.py's record_needs_tag arrives from an HTTPError on the tag POST, and a 422 there means the reference
already exists - not that the tag is missing. w16's 16681 and w19's 16628 were both recorded that way, and both rows were
false: v479.6 and its neighbours are on origin. A row is only a row if the tag is really absent, so the tag is read once
before anything is written.

Driven through land.py itself with its api() stubbed, so no network and nothing written:
  A  the tag is on origin: nothing is written, and the landing says why
  B  the tag is really absent: the row is written, with the merge and the version in it
  C  the row is never written for a merge the file already names (the idempotence the writer already had)
"""
import importlib.util, io, json, os, sys, contextlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

fails = []


def want(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond:
        fails.append(msg)


def drive(tag_exists, ledger=''):
    calls = []

    def fake_api(method, path, body=None, tok=None, quiet=False, **kw):
        calls.append((method, path, body))
        if method == 'GET' and '/git/ref/tags/' in path:
            return {'ref': path} if tag_exists else {'_http_error': '404'}
        if method == 'GET' and '/contents/' in path:
            import base64
            return {'content': base64.b64encode(ledger.encode('utf-8')).decode('ascii'), 'sha': 'a' * 40}
        return {}

    land.api = fake_api
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        land.record_needs_tag('probe', '900.1.0', 'abcdef1234567890', 'the tag POST answered 422', lane='w4', number=90001)
    return out.getvalue(), calls


# A: the tag is on origin
out, calls = drive(tag_exists=True)
puts = [c for c in calls if c[0] == 'PUT']
want(not puts, 'A: nothing is written when the tag is on origin (' + str(len(puts)) + ' writes)')
want('is on origin already' in out, 'A: and the landing says the tag is there: ' + out.strip()[:140])

# B: the tag is really absent
out, calls = drive(tag_exists=False)
puts = [c for c in calls if c[0] == 'PUT']
want(len(puts) == 1, 'B: the row is written when the tag is absent (' + str(len(puts)) + ' writes)')
if puts:
    import base64
    body = base64.b64decode(puts[0][2]['content']).decode('utf-8')
    want('abcdef12' in body and '900.1.0' in body, 'B: the row names the merge and the version: ' + body.strip().split('\n')[-1][:120])
    want('v900.1' in body, 'B: and the tag it owes')

# C: the file already names this merge - the writer's own idempotence still holds
out, calls = drive(tag_exists=False, ledger='| v900.1 | 900.1.0 | abcdef12 | probe | 2026-12-31 | w4 | 90001 |\n')
puts = [c for c in calls if c[0] == 'PUT']
want(not puts, 'C: a merge the file already names is not written again (' + str(len(puts)) + ' writes)')
want('already recorded' in out, 'C: and it says so: ' + out.strip()[:140])

print('PASS a version is recorded as owing a tag only when the tag is really absent')
sys.exit(1 if fails else 0)
