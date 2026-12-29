// GUARD-BUDGET: 60 s
// Round 16266 (w13), from w21's 16265: merge 2e1927cd1 carries 220.8.0, origin has no v220.8, no needs-tag row - the landing held v221.0.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def a_merge_left_without_a_tag_is_recorded():'), 'the rule has a name');
const records = (src.match(/a_merge_left_without_a_tag_is_recorded\(\):/g) || []).length;
assert.ok(records >= 2, 'both branches that end untagged ask it, found ' + records);
assert.ok(src.includes('so the version it was given never reached the commit'), 'the row says which branch it was');
assert.ok(src.includes('whose tag belongs to another merge'), 'and the other one names the tag that belongs elsewhere');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'a-merge-left-without-a-tag-is-recorded.py')"), 'the rule is a committed fixture');

const probe = `
import sys, urllib.error
sys.path.insert(0, 'scripts')
import land

rows = []
land.record_needs_tag = lambda tok, version, merge_sha, why, lane=None, number=None: rows.append((version, merge_sha, why))
land.a_merge_left_without_a_tag_is_recorded = lambda: True
land.declares_version = lambda files: True
land.version_in_commit = lambda tok, sha: '220.8.0'
land.NEEDS_TAG = 'rounds/needs-tag.md'
land.REPO = 'o/r'

# 1. the landing was given v221.0 and the merge carries 220.8.0 - 16265's shape
land._CLAIMED_VERSION = 'v221.0'
out = land.maybe_publish_release('tok', 'a' * 40, ['package.json'])
assert out is None, 'nothing is tagged'
assert len(rows) == 1, 'a row is written: ' + repr(rows)
assert rows[0][0] == '220.8.0' and rows[0][1] == 'a' * 40, 'it names the version the merge carries and the merge: ' + repr(rows[0])
assert 'never reached the commit' in rows[0][2], 'and says what happened: ' + repr(rows[0][2])

# 2. the tag already points at another merge
rows.clear()
land._CLAIMED_VERSION = None
land.merge_introduces_version = lambda tok, sha: True
land.version_in_commit = lambda tok, sha: '220.8.0'
# 16249's own check runs first inside publish_release: say the merge introduces its version, so this drives the tag-held branch
land.version_the_merge_introduces = lambda tok, sha: (True, '220.8.0', '219.1.0')
def api(method, path, payload=None, tok=None, quiet=False):
    if '/git/ref/tags/' in path:
        return {'object': {'sha': 'tagobject'}}
    if '/git/tags/' in path:
        return {'object': {'sha': 'b' * 40}}
    raise AssertionError('unexpected ' + method + ' ' + path)
land.api = api
land.tag_name_for = lambda v: 'v220.8'
land.release_exists = lambda tok, tag: True
land.stop = lambda code, msg, extra=None: (_ for _ in ()).throw(SystemExit(msg))
out = land.publish_release('tok', 'c' * 40)
assert out is None, 'the merge is not tagged by this landing'
assert len(rows) == 1, 'and it is recorded: ' + repr(rows)
assert rows[0][0] == '220.8.0' and 'belongs to another merge' in rows[0][2], 'with the reason: ' + repr(rows[0])
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a merge left without a tag is recorded');
