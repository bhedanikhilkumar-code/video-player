const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/w13.md'), 'utf8');
const needs = fs.readFileSync(path.join(root, 'rounds/needs-tag.md'), 'utf8');
assert.ok(!/^\| v295\.7 \|/m.test(needs), 'no needs-tag row for a version that is tagged');
assert.ok(note.includes('One version, one tag, one Release.'), 'the rule is in the lane note');
assert.ok(src.includes('def claim_jitter_seconds('), 'the claim has a jitter');
assert.ok(src.includes('def full_commit_sha('), 'a short sha is resolved');
assert.ok(src.includes('http_detail(e), NEEDS_TAG'), 'a refused tag prints what GitHub said');
const probe = String.raw`
import sys, io, contextlib, time, urllib.error
sys.path.insert(0, 'scripts')
import land

events = []
slept = []
def _sleep(s):
    slept.append(s)
    events.append(('sleep', round(s, 2)))
land.time.sleep = _sleep

# 1. the jitter retries the SAME version before it spends the next one
def fake_next(root, tok):
    events.append(('ask',))
    return 'v900.1'
land.next_version = fake_next
land.tags_on_origin = lambda root: set()
land.identity_tag = lambda *a, **k: ''
land.version_refusal_is_not_a_collision = lambda root: False
posts = []
def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'POST' and path.endswith('/git/refs'):
        posts.append(body['ref'])
        events.append(('post', body['ref']))
        if len(posts) <= 2:
            raise urllib.error.HTTPError(path, 422, 'exists', None, io.BytesIO(b'{"message":"Reference already exists"}'))
        return {'ref': body['ref']}
    if path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if '/commits/' in path:
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if path.endswith('/git/commits'):
        return {'sha': 'c' * 40}
    if '/git/ref/versions/' in path:
        return {'object': {'sha': 'c' * 40}}
    return {}
land.api = fake_api
got = land.claim_version('tok', '.', 99999, 'w13', 'probe')
assert got == 'v900.1', got
assert len(slept) == 1 and slept[0] > 0, ('one jittered wait before spending anything', slept)
assert events[0] == ('ask',), events[:2]
assert events[1] == ('post', 'refs/versions/v900.1'), events[:3]
assert events[2][0] == 'sleep', ('the first collision waits before anything else', events[:4])
assert events[3] == ('post', 'refs/versions/v900.1'), ('the SAME version is tried again after the wait', events[:5])

# 2. a short sha is resolved to the commit's own before the tag is made
calls = []
def api2(method, path, body=None, tok=None, quiet=False):
    calls.append(path)
    return {'sha': 'd' * 40}
land.api = api2
assert land.full_commit_sha('tok', '3604ed3d') == 'd' * 40, 'a short sha resolves'
assert land.full_commit_sha('tok', 'd' * 40) == 'd' * 40, 'a full sha is left alone'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - a lost version is retried and a short sha still tags');
