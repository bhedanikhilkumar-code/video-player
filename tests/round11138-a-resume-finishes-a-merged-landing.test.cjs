// Round 11138 (worker 4, from main). A landing call that dies after its merge line leaves two things undone: the merged
// branch is never deleted and the Pages check is never read. It happened three times in one night, and the lane's next
// --resume then merged a pull request that was already merged - or refused - while the branch sat on the remote.
//
// Driven against a stand-in API, the way round 8585 drives the release: the pull request comes back already merged, so the
// resume has to recognise that state and finish the steps rather than try to merge again. Round 13293 (w9) added the third
// step - the tag and its release - to this path, so the stand-in answers those endpoints and the guard asserts them too.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = `
import sys, json, io, contextlib, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

calls = []
tags = []
def fake_api(method, path, body=None, tok=None, quiet=False):
    calls.append((method, path))
    if path.endswith('/pulls/4242'):
        return {'number': 4242, 'merged': True, 'merged_at': '2026-12-17T10:00:00Z',
                'merge_commit_sha': 'feedfacefeedfacefeedfacefeedfacefeedface',
                'head': {'sha': 'c0ffee11c0ffee11c0ffee11c0ffee11c0ffee11', 'ref': 'round11111-a-round'},
                'title': 'Round 11111 (w4): a round'}
    if '/check-runs' in path:
        return {'check_runs': [{'name': 'Pages', 'status': 'completed', 'conclusion': 'success'}]}
    # Round 13293 (w9): a resume owes its tag and its release as well, because 13251 and 13257 merged through this path
    # with no tag at all. The stand-in answers the endpoints that step asks for, and stands in for the signing key by
    # saying there is none, so the landing takes the unsigned API path this guard can see.
    # Round 16986 (w4): the tag decision asks whether this merge INTRODUCES its version, so the stand-in answers the merge's parents and
    # the first parent's own package.json - 44.4.0 under a merge that carries 44.5.0, which is the merge whose tag is cut.
    if '/commits/feedface' in path and method == 'GET':
        return {'sha': 'feedfacefeedfacefeedfacefeedfacefeedface',
                'parents': [{'sha': 'beef1111beef1111beef1111beef1111beef1111'}]}
    if '/contents/package.json' in path and 'ref=beef1111' in path:
        import base64
        return {'content': base64.b64encode(json.dumps({'name': 'video-player', 'version': '44.4.0'}).encode()).decode()}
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
m.signed_tag_push = lambda *a, **k: False

buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.resume(4242)
said = buf.getvalue()
print(json.dumps({'said': said, 'calls': calls}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
const said = r.said;

// It recognises the state instead of trying to merge again.
assert.match(said, /was already merged as feedface/, 'the resume says the pull request was already merged: ' + said);
assert.ok(!r.calls.some(([method, p]) => method === 'PUT' && p.endsWith('/merge')),
  'and does not ask GitHub to merge it a second time: ' + JSON.stringify(r.calls));

// It finishes the two things the killed call left.
assert.ok(r.calls.some(([method, p]) => method === 'DELETE' && p.endsWith('/git/refs/heads/round11111-a-round')),
  'and deletes the merged branch: ' + JSON.stringify(r.calls));
assert.ok(r.calls.some(([, p]) => p.includes('/commits/feedface') && p.includes('check-runs')),
  'and reads the Pages check on the merge: ' + JSON.stringify(r.calls));

// Round 13293 (w9): the third thing a killed call leaves undone, and the one nobody noticed for two landings - the tag.
assert.ok(r.calls.some(([method, p]) => method === 'POST' && p.endsWith('/git/tags')),
  'and publishes the tag the merge carries: ' + JSON.stringify(r.calls));
assert.ok(r.calls.some(([, p]) => p.endsWith('/dispatches')),
  'and dispatches the release for it: ' + JSON.stringify(r.calls));

// The proof line still names both shas, because that is what a lane reports.
assert.match(said, /LANDED commit=c0ffee11c0ffee11c0ffee11c0ffee11c0ffee11 merge=feedfacefeedfacefeedfacefeedfacefeedface/,
  'and prints the LANDED line with the commit and the merge: ' + said);

console.log('round11138: a resume on an already-merged landing deletes the branch and reads the Pages check');
