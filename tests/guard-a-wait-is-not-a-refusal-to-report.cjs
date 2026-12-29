// GUARD-BUDGET: 60 s
// Round 16048 (w13): the refusal line 16047 added fired on the lock ref too - nine times for one wait, on 16047's own landing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes("and not str(_asked.get('ref') or '').endswith(LOCK_PATH):"), 'the lock ref is excluded by name');
assert.ok(src.includes('that refusal was for the ref %s at commit %s'), 'and every other ref create still reports its refusal');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land

BODY = b'{"message":"Object does not exist"}'
def refusing(req, timeout=None):
    raise urllib.error.HTTPError(req.full_url, 422, 'Unprocessable Entity', {}, io.BytesIO(BODY))
land.urllib.request.urlopen = refusing

def said_for(ref):
    out = io.StringIO()
    old = sys.stdout
    sys.stdout = out
    try:
        try:
            land.api('POST', '/repos/x/git/refs', {'ref': ref, 'sha': 'abc123'}, tok='t', quiet=True)
        except urllib.error.HTTPError:
            pass
    finally:
        sys.stdout = old
    return out.getvalue()

waiting = said_for('refs/' + land.LOCK_PATH)
assert 'that refusal was for the ref' not in waiting, 'a wait is not a lost landing: ' + waiting[:160]
landing = said_for('refs/heads/w19/round-16177')
assert 'that refusal was for the ref refs/heads/w19/round-16177' in landing, 'a branch ref create still says why: ' + landing[:160]
assert 'Object does not exist' in landing, 'with the body that names the cause'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a wait is not a refusal to report');
