// GUARD-BUDGET: 60 s
// Round 16259 (w13), from w16's 16211: merge e36159eb carries 215.1.0 and its parent carries 215.1.0, v215.1 is 16256's c1d0d4ae, and
// rounds/needs-tag.md has no row - the round added a function and nothing owes it a tag.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def a_repeat_merge_is_recorded():'), 'the rule has a name');
assert.ok(src.includes('if declares_version(files) and a_repeat_merge_is_recorded():'), 'the repeat case is asked where the publish is decided');
assert.ok(src.includes('on main under a version another merge published'), 'and the line says what happened to the work');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'a-repeat-merge-is-recorded.py')"), 'the rule is a committed fixture');

const probe = `
import sys
sys.path.insert(0, 'scripts')
import land

rows = []
land.record_needs_tag = lambda tok, version, merge_sha, why, lane=None, number=None: rows.append((version, merge_sha, why))
land.version_in_commit = lambda tok, sha: '215.1.0'
land.a_repeat_merge_is_recorded = lambda: True

# 1. a round that declares a version and whose merge introduces none is recorded
land.merge_introduces_version = lambda tok, sha: False
out = land.maybe_publish_release('tok', 'e' * 40, ['package.json', 'app-1.js'])
assert out is None, 'nothing is tagged for it'
assert len(rows) == 1, 'exactly one row is written: ' + repr(rows)
assert rows[0][0] == '215.1.0' and rows[0][1] == 'e' * 40, 'the row names the version and the merge: ' + repr(rows[0])
assert 'another merge published' in rows[0][2], 'and says whose version it is: ' + repr(rows[0][2])

# 2. a tooling round - one that declares no package.json - still passes quietly
rows.clear()
out = land.maybe_publish_release('tok', 'f' * 40, ['scripts/land.py'])
assert out is None and rows == [], 'a tooling round owes nothing and writes nothing: ' + repr(rows)

# 3. a merge that does introduce its version still goes to the tag path
rows.clear()
land.merge_introduces_version = lambda tok, sha: True
called = []
land.publish_release = lambda tok, sha: called.append(sha) or 'v215.2'
assert land.maybe_publish_release('tok', 'a' * 40, ['package.json']) == 'v215.2', 'the introducing case still publishes'
assert called == ['a' * 40] and rows == [], 'and writes no row'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a repeat merge that declared a version is recorded');
