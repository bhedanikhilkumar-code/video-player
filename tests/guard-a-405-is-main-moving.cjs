// GUARD-BUDGET: 60 s
// Round 16046 (w13), from w2's 16180: three rebuilt commits, three gates passed, three 405s, nothing landed. A 405 is the base moving, and
// GitHub answers mergeable=null while it recomputes - so each retry reads the pull request first, and a conflict is not waited out.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def merge_with_405_backoff(merge_once, pull, pr_title, sleep=None, pauses=(2, 5, 10), reread=None):'),
  'three retries, and the pull request is read between them');
assert.ok(src.includes('if reread is not None:'), 'the retry reads the pull request before it asks again');
assert.ok(src.includes("== 'dirty':"), 'and a conflict is not churn');
assert.ok(src.includes('so this merge is not waited out'), 'a conflict is raised at once, in its own words');
assert.ok(src.includes("_reread = None") && src.includes("api('GET', '/repos/%s/pulls/%s' % (REPO, _number), tok=token())"),
  'the caller hands the merge the read of its own pull request');

const probe = `
import io, sys, urllib.error
sys.path.insert(0, 'scripts')
import land

class Once(object):
    def __init__(self, fails, state=None):
        self.fails = fails
        self.asks = 0
        self.state = state or {'mergeable': None, 'mergeable_state': 'unknown'}
    def __call__(self, pull, title):
        self.asks += 1
        if self.asks <= self.fails:
            raise urllib.error.HTTPError('u', 405, 'Base branch was modified', {}, io.BytesIO(b''))
        return {'sha': 'mergesha', 'merged': True}

slept = []
def nap(n):
    slept.append(n)

# 1. main moves twice and settles: the merge lands on the third ask
once = Once(2)
reads = []
def reread():
    reads.append(1)
    return {'mergeable': None, 'mergeable_state': 'unknown'}
got = land.merge_with_405_backoff(once, {'number': 7}, 't', sleep=nap, reread=reread)
assert got['sha'] == 'mergesha', 'the merge lands once the base settles'
assert once.asks == 3, 'three asks: %r' % (once.asks,)
assert len(reads) == 2, 'and the pull request is read before each retry: %r' % (len(reads),)
assert slept == [2, 5], 'with the patience the landing has: %r' % (slept,)

# 2. it never settles: the 405 is raised after the last ask, not swallowed
once = Once(99)
slept[:] = []
try:
    land.merge_with_405_backoff(once, {'number': 7}, 't', sleep=nap, reread=reread)
    raise SystemExit('a merge that never settles must not report success')
except urllib.error.HTTPError as e:
    assert e.code == 405, e.code
assert once.asks == 4, 'three retries then the refusal: %r' % (once.asks,)

# 3. a conflict is not waited out
once = Once(99)
slept[:] = []
def dirty():
    return {'mergeable': False, 'mergeable_state': 'dirty'}
try:
    land.merge_with_405_backoff(once, {'number': 7}, 't', sleep=nap, reread=dirty)
    raise SystemExit('a dirty pull request must not be waited out')
except urllib.error.HTTPError as e:
    assert e.code == 405
assert once.asks == 1, 'a conflict is raised on the first refusal: %r' % (once.asks,)
assert slept == [], 'and nothing is slept: %r' % (slept,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a 405 is main moving, and a conflict is not waited out');
