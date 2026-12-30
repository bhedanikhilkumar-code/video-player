"""Round 16691 (w4): the backfill drops a row whose tag appeared before it writes.

rounds/needs-tag.md records a merge whose tag could not be published, and scripts/backfill-needs-tag.py cuts that tag later. The
plan is built from `git ls-remote` when the run starts; a landing's own release can publish the tag in the minutes after that,
and on 31 December 2026 it did twice in fifteen minutes - v471.4 and v472.1 were both cut on a merge whose tag had appeared
while the backfill was planning, leaving two versions on one merge. A version claim does not help against a lane that never
claims, so the row's own tag is read again immediately before anything is written, and a row whose tag now exists is dropped.

Three cases, driven through the script's own main() with a stubbed API (no network, nothing written):
  A  the tag appears between the plan and the write: the row is dropped, no version is claimed, no tag is cut, exit 0
  B  the tag is really absent: the version is claimed and the tag is cut, exactly as before - the check does not block work
  C  a row whose tag the plan already saw is pruned without a single API call
"""
import base64, importlib.util, io, json, os, sys, tempfile, contextlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT = os.path.join(ROOT, 'scripts', 'backfill-needs-tag.py')
if not os.path.exists(SCRIPT):
    print('SKIP scripts/backfill-needs-tag.py is not in this tree')
    sys.exit(0)

spec = importlib.util.spec_from_file_location('backfill', SCRIPT)
bf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bf)

PKG = base64.b64encode(b'{\n  "name": "probe",\n  "version": "1.0.0"\n}\n').decode('ascii')
fails = []


def want(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond:
        fails.append(msg)


def drive(tag_present_at_write, plan_tags=(), rows=None):
    """Run the script's main() against a stubbed API and return (rc, output, calls)."""
    calls = []

    class FakeApi:
        def __init__(self, tok, repo):
            self.calls = 0

        def __call__(self, method, path, body=None, quiet=False):
            self.calls += 1
            calls.append((method, path))
            if method == 'GET' and '/commits/' in path:
                return {'sha': 'a' * 40}
            if method == 'GET' and '/git/ref/tags/' in path:
                return {'ref': path} if tag_present_at_write else {'_http_error': '404'}
            if method == 'GET' and '/contents/package.json' in path:
                return {'content': PKG, 'sha': 'b' * 40}
            if method == 'PUT' and '/contents/' in path:
                return {'commit': {'sha': 'c' * 40}}
            if method == 'GET' and '/releases/tags/' in path:
                return {'id': 4242}
            if method == 'GET' and '/contents/' in path:
                return {'content': base64.b64encode(b'header\nrow\n').decode('ascii'), 'sha': 'd' * 40}
            return {}

    bf.Api = FakeApi
    bf.token = lambda a: 'probe'
    bf.remote_tags = lambda d: set(plan_tags)
    bf.remote_version_claims = lambda d: set()
    row = {'tag': 'v900.1', 'version': '900.1.0', 'merge': 'abcdef12', 'why': 'probe', 'line': 1}
    bf.read_rows = lambda p: (rows if rows is not None else [row], ['header', 'row'])
    bf.time = type('t', (), {'sleep': staticmethod(lambda s: None)})()
    argv = sys.argv
    sys.argv = ['backfill', '--repo-dir', ROOT, '--token-file', '/dev/null', '--apply']
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            rc = bf.main()
    except SystemExit as e:
        rc = e.code
    finally:
        sys.argv = argv
    return rc, out.getvalue(), calls


# A: the tag appears while the run is planning - the row must be dropped, not tagged
rc, out, calls = drive(tag_present_at_write=True)
claims = [c for c in calls if c[0] == 'POST' and '/git/refs' in c[1] and 'versions' in json.dumps(c)]
tags = [c for c in calls if c[0] == 'POST' and '/git/refs' in c[1] and 'refs/tags' in json.dumps(c)]
want(rc == 0, 'A: the run exits clean when it drops a row (' + str(rc) + ')')
want('dropped instead of tagged' in out, 'A: it says the row was dropped rather than tagged: ' + out.strip().split('\n')[-1][:120])
want(not claims, 'A: no version is claimed for a row whose tag appeared')
want(not tags, 'A: no tag is cut for it')
want('1 pruned' in out and '0 backfilled' in out, 'A: it counts the row as pruned, not backfilled')

# B: the tag is really absent - the work goes ahead exactly as before
rc, out, calls = drive(tag_present_at_write=False)
claimed = [c for c in calls if c[0] == 'POST' and '/git/refs' in c[1]]
want(rc == 0, 'B: the run exits clean when it does the work (' + str(rc) + ')')
want(len(claimed) >= 2, 'B: it claims the version and creates the branch (' + str(len(claimed)) + ' ref writes)')
want('1 backfilled' in out, 'B: it reports the row backfilled: ' + out.strip().split('\n')[-1][:120])
want('dropped instead of tagged' not in out, 'B: and nothing was dropped')

# C: the plan already saw the tag - pruned with no API call at all
rc, out, calls = drive(tag_present_at_write=False, plan_tags=('v900.1',))
want(rc == 0, 'C: the run exits clean (' + str(rc) + ')')
want('tag v900.1 exists, row dropped' in out, 'C: a row whose tag the plan saw is dropped in the plan: ' + out.strip()[:120])
want(not calls, 'C: and no API call is made for it (' + str(len(calls)) + ' calls)')

print('PASS the backfill re-checks the row tag before it writes, and still backfills a row that needs it')
sys.exit(1 if fails else 0)
