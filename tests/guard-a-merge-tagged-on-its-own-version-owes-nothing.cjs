// GUARD-BUDGET: 60 s
// Round 16271 (w13), from main: 16266 (v222.4 -> 8682ba83) and 16175 (v210.4 -> 4e6d50c1) were reported "the version is owed" while tagged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def tag_points_at_this_merge(tok, version, merge_sha):'), 'the merge tag is read');
assert.ok(src.includes('if a_merge_tagged_on_its_own_version_owes_nothing() and tag_points_at_this_merge('), 'before the branch calls it owed');
assert.ok(src.includes('so nothing is owed for'), 'and the line says nothing is owed');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'a-merge-tagged-on-its-own-version-owes-nothing.py')"), 'the rule is a committed fixture');
const owed = src.indexOf("so the version did not reach the commit");
const check = src.indexOf('if a_merge_tagged_on_its_own_version_owes_nothing()');
assert.ok(check > 0 && owed > check, 'the tag is read before anything is called owed');

const probe = `
import sys, urllib.error
sys.path.insert(0, 'scripts')
import land

rows = []
land.record_needs_tag = lambda tok, version, merge_sha, why, lane=None, number=None: rows.append((version, merge_sha, why))
land.a_merge_left_without_a_tag_is_recorded = lambda: True
land.a_merge_tagged_on_its_own_version_owes_nothing = lambda: True
land.declares_version = lambda files: True
land.NEEDS_TAG = 'rounds/needs-tag.md'
land.REPO = 'o/r'
land.tag_name_for = lambda v: 'v' + '.'.join(str(v).split('.')[:2])
land._CLAIMED_VERSION = 'v222.5'

# 1. the merge carries 222.4.0 and v222.4 points at it: nothing is owed, no row
land.version_in_commit = lambda tok, sha: '222.4.0'
def api_tagged(method, path, payload=None, tok=None, quiet=False):
    if '/git/ref/tags/' in path:
        return {'object': {'sha': 'tagobj'}}
    if '/git/tags/' in path:
        return {'object': {'sha': 'a' * 40}}
    raise AssertionError('unexpected ' + method + ' ' + path)
land.api = api_tagged
out = land.maybe_publish_release('tok', 'a' * 40, ['package.json'])
assert out == 'v222.4', 'the tag that already names it is returned: ' + repr(out)
assert rows == [], 'and no row is written: ' + repr(rows)

# 2. the merge carries 220.8.0 and there is no tag: the row is written, as before
rows.clear()
land.version_in_commit = lambda tok, sha: '220.8.0'
def api_missing(method, path, payload=None, tok=None, quiet=False):
    if '/git/ref/tags/' in path:
        raise urllib.error.HTTPError(path, 404, 'Not Found', None, None)
    raise AssertionError('unexpected ' + method + ' ' + path)
land.api = api_missing
out = land.maybe_publish_release('tok', 'b' * 40, ['package.json'])
assert out is None, 'nothing is tagged here'
assert len(rows) == 1 and rows[0][0] == '220.8.0', 'the merge is recorded: ' + repr(rows)
assert 'never reached the commit' in rows[0][2], 'with the reason it was recorded before: ' + repr(rows[0][2])

# 3. the tag exists but points at another merge: still owed
rows.clear()
def api_elsewhere(method, path, payload=None, tok=None, quiet=False):
    if '/git/ref/tags/' in path:
        return {'object': {'sha': 'tagobj'}}
    if '/git/tags/' in path:
        return {'object': {'sha': 'c' * 40}}
    raise AssertionError('unexpected ' + method + ' ' + path)
land.api = api_elsewhere
out = land.maybe_publish_release('tok', 'b' * 40, ['package.json'])
assert out is None and len(rows) == 1, 'a tag on another merge is still a debt: ' + repr(rows)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a merge tagged on its own version owes nothing');
