const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def the_body_says_the_base_moved('), 'the 405 body is read');
assert.ok(src.includes('the base moved after the checks'), 'the base is read again before the merge');
const at = src.indexOf('the base moved after the checks');
const put = src.indexOf("api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number'])");
assert.ok(at > 0 && put > at, 'that read sits immediately before the merge call');
const probe = String.raw`
import sys
sys.path.insert(0, 'scripts')
import land
moved = ['Base branch was modified. Review and try the merge again.',
         '{"message":"Base branch was modified. Review and try the merge again."}']
for text in moved:
    assert land.the_body_says_the_base_moved(text) is True, text
quiet = ['Pull request is not mergeable', '{"message":"Merge conflict"}', '', None]
for text in quiet:
    assert land.the_body_says_the_base_moved(text) is False, text
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - the base is read before the merge, and GitHub\'s sentence is read');
