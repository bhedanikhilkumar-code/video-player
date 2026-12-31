const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(!/globals\(\)\['_CLAIMED_VERSION'\] = claim_version_for_round\(/.test(src),
  'a landing does not reserve a version before the lock');
assert.ok(/globals\(\)\['_CLAIMED_VERSION'\] = version_for_number\(root, _number\)/.test(src),
  'it reads back the version a ref already names, and nothing more');
const probe = String.raw`
import sys, subprocess
sys.path.insert(0, 'scripts')
import land
land.git_fetch = lambda root, *a, **k: None
land._CLAIMED_VERSION = None
class R:
    def __init__(self, out): self.stdout = out
def fake_run(cmd, **kw):
    return R('refs/versions/v900.1\tversion v900.1 claimed 2026-12-30T00:00:00Z by w13 with round 9999 - probe\n')
land.subprocess.run = fake_run
assert land.version_for_number('.', 9999) == 'v900.1', 'a ref that names the round is read back'
assert land.version_for_number('.', 10000) is None, 'a round no ref names is not claimed by reading'
land.subprocess.run = lambda cmd, **kw: R('')
assert land.version_for_number('.', 9999) is None, 'no ref, no claim'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - nothing reserves a version before the lock');
