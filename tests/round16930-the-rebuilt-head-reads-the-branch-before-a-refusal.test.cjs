// GUARD-BUDGET: 30 s
// Round 16930 (w4): the rebuilt head reads the branch before it believes a refusal.
//
// 13041's rule, in the one place that did not have it: a createCommitOnBranch answer is not the repository. A refusal can arrive while
// the commit was created anyway, so rebuild_head_on_branch reads the branch - a commit on top of the expected head is this rebuild's
// and the landing carries on from it; only a branch still on the head means the rebuild did not happen and the landing stops.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const driver = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

HEAD = 'a' * 40
MADE = 'b' * 40

def run(ref_now, parents):
    calls = []
    seen = {'ref': 0}
    def api(method, path, body=None, tok=None, quiet=False):
        calls.append(method + ' ' + path)
        if method == 'GET' and '/git/ref/heads/' in path:
            seen['ref'] += 1
            if seen['ref'] == 1:
                return {'object': {'sha': HEAD}}
            if ref_now is None:
                raise RuntimeError('unreadable')
            return {'object': {'sha': ref_now}}
        if method == 'GET' and '/commits/' in path:
            return {'parents': [{'sha': p} for p in parents]}
        return {}
    land.api = api
    land.graphql = lambda q, v, tok: {'errors': [{'message': 'the server said no'}]}
    land.token = lambda: 'tok'
    try:
        made = land.rebuild_head_on_branch('tok', 'lane4/x', 'a message', 'index.html', 'text')
        return {'made': made, 'calls': calls}
    except SystemExit as e:
        return {'stopped': e.code if isinstance(e.code, int) else 1, 'calls': calls}

out = {}
out['made_anyway'] = run(MADE, [HEAD])
out['not_made'] = run(HEAD, [HEAD])
out['unreadable'] = run(None, [HEAD])
out['moved_elsewhere'] = run('c' * 40, ['d' * 40])
print('RESULT ' + json.dumps(out))
`;

const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report every case: ' + out.slice(-600));
const v = JSON.parse(m[1]);

assert.equal(v.made_anyway.made, 'b'.repeat(40),
  'a refusal whose commit was made anyway is carried, not thrown away: ' + JSON.stringify(v.made_anyway));
assert.ok(v.made_anyway.calls.filter((c) => c.indexOf('/git/ref/heads/') > -1).length >= 2,
  'and the branch was read before the answer was believed: ' + JSON.stringify(v.made_anyway.calls));
assert.equal(v.not_made.stopped, 4,
  'a branch still on the expected head means the rebuild did not happen, and the landing stops: ' + JSON.stringify(v.not_made));
assert.equal(v.unreadable.stopped, 4,
  'an unreadable branch leaves the answer deciding, as before: ' + JSON.stringify(v.unreadable));
assert.equal(v.moved_elsewhere.stopped, 4,
  'a branch carrying a commit that is not on the expected head is not this rebuild: ' + JSON.stringify(v.moved_elsewhere));

console.log('ok - the rebuilt head reads the branch: a commit made despite a refusal is carried, and only a branch still on the head stops the landing');
