// GUARD-BUDGET: 60 s
// Round 16047 (w13), from w19's five aborts: the 422 on the ref create was quiet, so the body that names the cause never reached the log.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def ref_create_refusal_is_read():'), 'a refused ref create is read whatever the caller asked for');
assert.ok(src.includes("str(path).endswith('/git/refs')"), 'and it is the ref create this is about');
assert.ok(src.includes("read the pair, not the code"), 'the line says what to read');
assert.ok(src.includes("_asked.get('ref')") && src.includes("_asked.get('sha')"), 'with the ref and the commit it names');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land

BODY = b'{"message":"Object does not exist","errors":[{"resource":"Reference","code":"custom","field":"sha"}]}'
def refusing(req, timeout=None):
    raise urllib.error.HTTPError(req.full_url, 422, 'Unprocessable Entity', {}, io.BytesIO(BODY))
land.urllib.request.urlopen = refusing

out = io.StringIO()
old = sys.stdout
sys.stdout = out
try:
    try:
        land.api('POST', '/repos/x/git/refs', {'ref': 'refs/heads/w19/round-16177', 'sha': 'abc123def'}, tok='t', quiet=True)
    except urllib.error.HTTPError:
        pass
finally:
    sys.stdout = old
said = out.getvalue()
assert 'refused with http 422' in said, said[:200]
assert 'Object does not exist' in said, 'the body GitHub sent is the cause: ' + said[:200]
assert 'refs/heads/w19/round-16177' in said, 'the ref it was asked for: ' + said[:200]
assert 'abc123def' in said, 'and the commit it names, which is the ordering question: ' + said[:200]
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a refused ref create says why');
