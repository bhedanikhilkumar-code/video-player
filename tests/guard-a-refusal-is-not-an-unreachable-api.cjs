// GUARD-BUDGET: 60 s
// Round 16040 (w13): an HTTPError is a URLError, so a refused lock read (404, absent ref) or a refused create (422, somebody holds it) printed
// "the GitHub API could not be reached from this box", slept 3 s and asked again before raising - on every attempt of a wait.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes("if isinstance(e, urllib.error.HTTPError):"), 'the unreachable handler must tell the server answering from the box not reaching it');
assert.ok(src.includes("if 400 <= int(getattr(e, 'code', 0) or 0) < 500:"), 'a 4xx is a refusal');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land

calls = []
class Answer(object):
    def __init__(self, code):
        self.code = code
    def read(self):
        return b'{}'

def refusing(code):
    def urlopen(req, timeout=None):
        calls.append(req.full_url)
        raise urllib.error.HTTPError(req.full_url, code, 'refused', {}, io.BytesIO(b'{"message":"no"}'))
    return urlopen

def broken(req, timeout=None):
    calls.append(req.full_url)
    raise urllib.error.URLError('connection reset')

land.urllib.request.urlopen = refusing(404)
err = io.StringIO()
old = sys.stderr
sys.stderr = err
try:
    land.api('GET', '/repos/x/git/ref/locks/land', tok='t')
except urllib.error.HTTPError:
    pass
finally:
    sys.stderr = old
said = err.getvalue()
assert 'could not be reached' not in said, 'a 404 is the ref being absent, not an API this box cannot reach: ' + said[:120]
assert len(calls) == 1, 'and it is not sent again: %d calls' % len(calls)

calls[:] = []
land.urllib.request.urlopen = refusing(422)
err = io.StringIO()
old = sys.stderr
sys.stderr = err
try:
    land.api('POST', '/repos/x/git/refs', {'ref': 'refs/locks/land', 'sha': 'a'}, tok='t')
except urllib.error.HTTPError:
    pass
finally:
    sys.stderr = old
said = err.getvalue()
assert 'could not be reached' not in said, 'a 422 is somebody holding the lock: ' + said[:120]
assert len(calls) == 1, 'and a refused create is not sent again: %d calls' % len(calls)

calls[:] = []
land.urllib.request.urlopen = broken
err = io.StringIO()
old = sys.stderr
sys.stderr = err
try:
    land.api('GET', '/repos/x/git/ref/locks/land', tok='t')
except urllib.error.URLError:
    pass
finally:
    sys.stderr = old
said = err.getvalue()
assert 'could not be reached' in said, 'a connection that never answered is still said out loud: ' + said[:120]
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a refusal is not an unreachable API');
