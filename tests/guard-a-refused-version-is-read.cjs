// GUARD-BUDGET: 60 s
// Round 16045 (w13), from w19's three aborts: v201.9, v202.8 and v203.0 were each refused with 422 and each time no ref was there afterwards.
// A collision leaves the winner's ref behind; an absent ref means the commit is not visible yet, and taking the next number only spends one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def version_refusal_is_not_a_collision(root):'), 'a refused version ref is read before it is called a collision');
assert.ok(src.includes("_rule_fixture(root, 'version-refusal.py')"), 'the rule is a committed fixture the guard can drive');
assert.ok(src.includes("api('GET', '/repos/%s/git/ref/%s' % (REPO, version_ref(version).replace('refs/', '', 1)), tok=tok, quiet=True)"),
  'the refusal is answered by looking for the ref, not by assuming somebody took it');
assert.ok(src.includes('This landing asks for the same version once more rather than spending the next number'),
  'and with no ref there the same version is asked for again');
assert.ok(/_detail = http_detail\(e\)/.test(src) && /was claimed by another lane between the read and the claim \(\%s\)/.test(src),
  'the body is kept in the collision line, not only in the stop branch');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land
assert land.api_stub() is None, 'no stub in this drive'

asked = []
def fake_next_version(root, tok):
    asked.append(len(asked) + 1)
    return '9.%d.0' % len(asked)
land.next_version = fake_next_version
land.tags_on_origin = lambda root: set()

STATE = {'ref_exists': False, 'refs_posts': 0}
def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and '/git/ref/heads/main' in path:
        return {'object': {'sha': 'tipshatip'}}
    if method == 'GET' and '/git/ref/versions/' in path:
        if STATE['ref_exists']:
            return {'object': {'sha': 'heldsha'}}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, io.BytesIO(b''))
    if method == 'GET' and '/commits/' in path:
        return {'commit': {'tree': {'sha': 'treesha'}}}
    if method == 'POST' and path.endswith('/git/commits'):
        return {'sha': 'versionsha'}
    if method == 'POST' and path.endswith('/git/refs'):
        STATE['refs_posts'] += 1
        if STATE['refs_posts'] == 1:
            raise urllib.error.HTTPError(path, 422, 'Unprocessable Entity', {}, io.BytesIO(b'{"message":"Object does not exist"}'))
        return {'ref': body['ref']}
    return {}
land.api = fake_api

# 1. refused with no ref behind it: the same version is asked for again, and no number is spent
got = land.claim_version('t0ken', '.', 16045, 'w13/round-16045', why='guard')
assert got == '9.1.0', 'the version that was refused is the version the landing takes: %r' % (got,)
assert len(asked) == 1, 'and no second version was read: %r' % (asked,)
assert STATE['refs_posts'] == 2, 'the same ref was asked for twice: %d' % STATE['refs_posts']

# 2. refused with the ref there: somebody holds it, so the next version is the right answer
asked[:] = []
STATE['refs_posts'] = 0
STATE['ref_exists'] = True
def api_held(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and '/git/ref/versions/' in path:
        if STATE['refs_posts'] >= 1 and path.endswith('9.1.0'):
            return {'object': {'sha': 'heldsha'}}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, io.BytesIO(b''))
    return fake_api(method, path, body, tok, quiet)
land.api = api_held
got = land.claim_version('t0ken', '.', 16045, 'w13/round-16045', why='guard')
assert got == '9.2.0', 'a real collision takes the next version: %r' % (got,)
assert len(asked) == 2, 'and only then is a second version read: %r' % (asked,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a refused version is read before it is called a collision');
