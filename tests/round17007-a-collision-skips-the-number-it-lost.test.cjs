#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 17007 (w4): a version collision moves the landing past the number it lost, even when the claims listing lags.
//
// w21 lost three numbers in a row: v593.6 "was claimed by another lane between the read and the claim, and the next two versions went
// the same way". The retry does re-derive from the tags and the claims, but the claims are a LISTING, and a ref another lane made a
// moment ago is not in it yet - so the re-derivation hands back the number that was just refused, and the landing spends the same
// number again until it gives up.
//
// Two cases drive claim_version, the allocator the desk uses at --number:
//   - the collision is real (the ref of that name is there): the landing must move to a number above the one it lost, and create its
//     ref under the new name, in one retry;
//   - the refusal has no ref behind it (eventual consistency): it must ask for the same version again, exactly as 16045 says.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import contextlib, importlib.util, io, json, sys, urllib.error

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def run(held):
    posts = []
    state = {'refused': False}

    def api(method, p, body=None, tok=None, quiet=False):
        if method == 'GET' and p.endswith('/git/ref/heads/main'):
            return {'object': {'sha': 'a' * 40}}
        if method == 'GET' and '/commits/' in p:
            return {'commit': {'tree': {'sha': 'b' * 40}}}
        if method == 'POST' and p.endswith('/git/commits'):
            return {'sha': 'c' * 40}
        if method == 'POST' and p.endswith('/git/refs'):
            ref = (body or {}).get('ref')
            posts.append(ref)
            # Every claim on the version the tags say is next is refused, because another lane's ref of that name is there: a retry
            # of the same name cannot succeed, which is what a real collision is.
            if ref.endswith('v593.6'):
                # Held: the ref is there, so every attempt on that name is refused. Absent: the refusal is the API not seeing the
                # commit yet, so the second attempt on the same name succeeds - that is the case 16045 asks again for.
                if held or not state['refused']:
                    state['refused'] = True
                    raise urllib.error.HTTPError(p, 422, 'Reference already exists', {}, None)
            return {'ref': ref}
        if method == 'GET' and '/git/ref/refs/versions/' in p:
            if held:
                return {'ref': p.split('/git/ref/', 1)[1], 'object': {'sha': 'd' * 40}}
            raise urllib.error.HTTPError(p, 404, 'Not Found', {}, None)
        return {}

    m.api = api
    m.api.__module__ = m.__name__
    m.api.__name__ = 'api'
    m.token = lambda: 'tok'
    # The tags say 593.6 is next; the claims listing is EMPTY - the ref another lane just made is not in it yet, which is the shape
    # w21 met. The base carries no version of its own.
    m.tags_on_origin = lambda root: ['593.5']
    m.versions_claimed = lambda tok: []
    m.package_version_key_at = lambda root, ref: None
    m.version_refusal_is_not_a_collision = lambda root: True
    m.time = type('T', (), {'sleep': staticmethod(lambda s: None)})
    m._CLAIMED_VERSION = None
    buf = io.StringIO()
    code, version = 0, None
    with contextlib.redirect_stdout(buf):
        try:
            version = m.claim_version('tok', '.', 17007, 'w4', 'guard')
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 1
    return {'code': code, 'version': version, 'posts': posts, 'said': buf.getvalue()[-800:]}

print('PROBE' + json.dumps({'held': run(True), 'absent': run(False)}))
`;

const p = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 60000, cwd: ROOT });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the driver printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

assert.equal(r.held.code, 0, 'a real collision stopped the landing instead of moving past the number it lost: ' + JSON.stringify(r.held));
assert.notEqual(String(r.held.version), '593.6',
  'the landing took the version another lane holds, so its ref is a lie: ' + JSON.stringify(r.held));
assert.equal(String(r.held.version).replace(/^v/, ''), '593.7',
  'the collision did not move the landing to the next free number: ' + JSON.stringify({ version: r.held.version, posts: r.held.posts }));
assert.equal(r.held.posts[r.held.posts.length - 1], 'refs/versions/v593.7',
  'the ref the landing created still names the number it lost: ' + JSON.stringify(r.held.posts));
assert.deepEqual(r.held.posts, ['refs/versions/v593.6', 'refs/versions/v593.6', 'refs/versions/v593.7'],
  'the landing must ask once more for the same name (the retry 16045 keeps) and then take the next free number, not spend the lost one '
  + 'again: ' + JSON.stringify(r.held.posts));

assert.equal(r.absent.code, 0, 'a refusal with no ref behind it stopped the landing: ' + JSON.stringify(r.absent));
assert.equal(String(r.absent.version).replace(/^v/, ''), '593.6',
  'a refusal with no ref behind it did not ask for the same version again: ' + JSON.stringify(r.absent));

console.log('PASS a real collision moves the landing past the number it lost, and a refusal with no ref behind it asks again');
