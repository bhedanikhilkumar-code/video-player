// GUARD-BUDGET: 30 s
// Round 16744 (w4, for w13's kit): a needs-tag row is written only for a merge that owes a version.
//
// rounds/needs-tag.md is written from a failed tag POST. A round that publishes nothing carries its base's version, so several
// such rounds in a row share one number: one of them introduces it and the rest carry it. 16724 already stops a row when the
// tag is on origin - that is the case the backfill pruned 116 rows of. What is left is the version that has NOT been tagged
// yet: every merge carrying it writes its own row, so one owed version is recorded once per merge instead of once.
//
// The decision belongs to the writer, so this drives the writer: record_needs_tag with the API stubbed, both ways. A merge
// that introduces no version writes nothing; a merge that introduces one still writes its row, because that is the row the
// backfill needs. Getting the second case wrong would lose a real gap, which is worse than the duplicates.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, sys, urllib.error
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

writes = []

class Tok:
    pass

def fake_api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET' and '/git/ref/tags/' in path:
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if method == 'GET' and '/contents/' in path:
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if method == 'PUT':
        writes.append((path, body))
        return {}
    return {}

land.api = fake_api
land.REPO = 'probe/probe'
sha = 'abcdef1234567890abcdef1234567890abcdef12'

def ask(introduced):
    del writes[:]
    land.version_the_merge_introduces = lambda tok, merge: (introduced, '36.2.0', '36.2.0')
    land.record_needs_tag(Tok(), '36.2.0', sha, 'probe: the tag could not be published')
    return len(writes)

out = {
  'carries_only': ask(''),          # the merge carries its base's version: it owes nothing
  'introduces':   ask('403.6.0'),   # the merge introduces a version: the row is the backfill's record of it
}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what the writer wrote: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.equal(v.carries_only, 0,
  'a merge that carries the version its first parent carries introduces nothing, so nothing can owe a tag for it - and a row '
  + 'written here is one more false gap for the backfill to prune');
assert.equal(v.introduces, 1,
  'and a merge that DOES introduce a version still writes its row when the tag is absent - losing that row would hide a real '
  + 'gap, which is the worse mistake of the two');
console.log('ok - the row is written for the merge that owes a version and for no other');
