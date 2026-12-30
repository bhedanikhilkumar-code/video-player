const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def a_read_found_nothing('), 'a 404 on a read is told apart');
assert.ok(src.includes('The merge itself was not asked for'), 'and it says the merge was not asked for');
const probe = String.raw`
import sys, urllib.error
sys.path.insert(0, 'scripts')
import land
def err(code, url):
    return urllib.error.HTTPError(url, code, 'x', {}, None)
assert land.a_read_found_nothing(err(404, 'https://api.github.com/repos/o/r/git/ref/versions/v36.3')) is True
assert land.a_read_found_nothing(err(404, 'https://api.github.com/repos/o/r/contents/package.json?ref=v36.3')) is True
assert land.a_read_found_nothing(err(404, 'https://api.github.com/repos/o/r/pulls/1/merge')) is False
assert land.a_read_found_nothing(err(405, 'https://api.github.com/repos/o/r/git/ref/versions/v36.3')) is False
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - a 404 on a read is not reported as a failed merge');
