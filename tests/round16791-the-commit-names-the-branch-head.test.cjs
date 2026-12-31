// GUARD-BUDGET: 30 s
// Round 16791 (w4): a commit on a branch that already stands somewhere names that head, and drops a deletion it does not have.
//
// w21's KIT62: a pull request update answered 422 (every landing's branch conflicts, because the merge renames app-1), the round
// was re-applied, and the commit then failed with "the commit for the round did not happen". Two things are wrong in that shape.
// A branch that already carries a commit is not a branch at the base, and createCommitOnBranch refuses an expectedHeadOid that is
// not the head. And a re-applied bundle round deletes the OLD bundle, computed against the base it was re-applied onto - a path
// the branch head does not have, which GitHub refuses for the whole mutation, so one stale path costs the landing.
//
// Both are asked of the two helpers the commit path now uses, with the API stubbed: the head is the branch's own when it has one,
// the base when it has none, and a deletion the head does not carry is dropped while one it does carry is kept.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, sys, urllib.error
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

BRANCH_HEAD = 'b' * 40
BASE = 'a' * 40

def world(branch_head, present):
    def api(method, path, body=None, tok=None, quiet=False):
        if '/git/ref/heads/' in path or '/git/refs/heads/' in path:
            if branch_head is None:
                raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
            return {'object': {'sha': branch_head}}
        if '/contents/' in path:
            name = path.split('/contents/', 1)[1].split('?', 1)[0]
            if name in present:
                return {'name': name}
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {}
    return api

out = {}
land.api = world(BRANCH_HEAD, {'app-1.newhash.js': {}})
out['head_when_branch_has_one'] = land.branch_head_for_commit('tok', 'w4/probe', BASE)
out['kept_and_dropped'] = land.deletions_that_exist('tok', BRANCH_HEAD, ['app-1.oldhash.js', 'app-1.newhash.js'])
land.api = world(None, {})
out['head_when_branch_is_gone'] = land.branch_head_for_commit('tok', 'w4/probe', BASE)
out['base'] = BASE
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what the commit path decides: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.equal(v.head_when_branch_has_one, 'b'.repeat(40),
  'the expected head must be the branch\'s own head when the branch already stands somewhere - naming the base is what '
  + 'createCommitOnBranch refuses, and the landing then reports "the commit for the round did not happen"');
assert.equal(v.head_when_branch_is_gone, v.base,
  'and the base when the branch has no head at all, which is the ordinary first landing');
assert.deepEqual(v.kept_and_dropped, ['app-1.newhash.js'],
  'a deletion the branch head does not have must be dropped - it is already deleted, and naming it refuses the whole '
  + 'mutation - while one the head does have is kept');
console.log('ok - the commit names the branch head and never a deletion the head does not have');
