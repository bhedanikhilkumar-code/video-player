// GUARD-BUDGET: 30 s
// Round 16892 (w4): a dirty verdict inside the 405 backoff updates the branch and asks again.
//
// The abort class w3, w14, w8 and w16 all lost rounds to: the pull request reads mergeable=False mergeable_state=dirty with no
// conflicting file, the merge PUT answers 405, the round is handed back, re-applied, the base moves again, dirty again - and the
// pull request is closed. merge_once already answers the FIRST ask that way (update_the_branch_from_main, then merge on that head);
// the backoff did not, so the same move cost a prep, a second gate and a second test, or the round.
//
// Drives merge_with_405_backoff itself with a merge that 405s once: dirty with no conflict and a fix that works -> merged on the
// second ask with no re-apply; a conflicting file -> raised at once and no fix attempted; a fix that fails or raises -> raised;
// and a caller with no callback behaves exactly as before.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const driver = `
import json, sys, urllib.error
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

FILES = []
land.dirty_verdict_rule = lambda: True
land.conflicting_files = lambda root, b, h, number=None: list(FILES)

def http405():
    return urllib.error.HTTPError('u', 405, 'base branch was modified', None, None)

PULL = {'number': 4242, 'base': {'sha': 'b' * 40}, 'head': {'sha': 'h' * 40}}

def run(files, fix_result=None, fix_present=True, merge_fails=1):
    global FILES
    FILES = files
    calls = {'merge': 0, 'fix': 0}
    def merge_once(pull, title):
        calls['merge'] += 1
        if calls['merge'] <= merge_fails:
            raise http405()
        return {'sha': 'm' * 40}
    def fix(pull):
        calls['fix'] += 1
        if isinstance(fix_result, Exception):
            raise fix_result
        return fix_result
    kw = {'fix_dirty': fix} if fix_present else {}
    try:
        res = land.merge_with_405_backoff(merge_once, dict(PULL), 'a title', sleep=lambda s: None, pauses=(0, 0, 0),
                                          reread=lambda: {'mergeable': False, 'mergeable_state': 'dirty'}, **kw)
        return {'ok': True, 'sha': res.get('sha'), 'calls': calls}
    except urllib.error.HTTPError as e:
        return {'ok': False, 'code': e.code, 'calls': calls}
    except TypeError as e:
        # a backoff that cannot take the callback at all is the machinery this round is about
        return {'ok': False, 'code': 'TypeError', 'calls': calls, 'why': str(e)}

out = {}
out['fixed'] = run([], fix_result=True)
out['conflict'] = run(['app.js'])
out['fixfailed'] = run([], fix_result=False)
out['fixraised'] = run([], fix_result=RuntimeError('nope'))
out['nocallback'] = run([], fix_present=False)
print('RESULT ' + json.dumps(out))
`;

const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report every case: ' + out.slice(-600));
const v = JSON.parse(m[1]);

assert.equal(v.fixed.ok, true,
  'dirty with no conflicting file and a working update merges instead of handing the round back: ' + JSON.stringify(v.fixed));
assert.equal(v.fixed.sha, 'm'.repeat(40), 'and it is the merge that was asked again: ' + JSON.stringify(v.fixed));
assert.equal(v.fixed.calls.merge, 2, 'the merge was asked twice - once refused, once on the new head: ' + JSON.stringify(v.fixed.calls));
assert.equal(v.fixed.calls.fix, 1, 'and the branch was updated exactly once: ' + JSON.stringify(v.fixed.calls));

assert.equal(v.conflict.ok, false, 'a conflicting file is still raised, not waited out: ' + JSON.stringify(v.conflict));
assert.equal(v.conflict.code, 405, 'as the 405 it was: ' + JSON.stringify(v.conflict));
assert.equal(v.conflict.calls.fix, 0, 'and the branch is not updated over a real conflict: ' + JSON.stringify(v.conflict.calls));
assert.equal(v.conflict.calls.merge, 1, 'the merge is not asked again over a conflict: ' + JSON.stringify(v.conflict.calls));

assert.equal(v.fixfailed.ok, false, 'an update that does not happen leaves the refusal standing: ' + JSON.stringify(v.fixfailed));
assert.equal(v.fixfailed.code, 405, 'and it is the same 405: ' + JSON.stringify(v.fixfailed));
assert.equal(v.fixfailed.calls.merge, 1, 'nothing was asked twice on a head that did not move: ' + JSON.stringify(v.fixfailed.calls));

assert.equal(v.fixraised.ok, false, 'an update that raises leaves the refusal standing too: ' + JSON.stringify(v.fixraised));
assert.equal(v.fixraised.code, 405, 'and the exception does not escape as something else: ' + JSON.stringify(v.fixraised));

assert.equal(v.nocallback.ok, false, 'a caller with no callback behaves exactly as before: ' + JSON.stringify(v.nocallback));
assert.equal(v.nocallback.code, 405, 'and sees the same 405: ' + JSON.stringify(v.nocallback));
assert.equal(v.nocallback.calls.merge, 1, 'with one ask: ' + JSON.stringify(v.nocallback.calls));

console.log('ok - a dirty verdict with no conflict updates the branch and asks again; a conflict, a failed update and no callback all still refuse');
