// GUARD-BUDGET: 30 s
// Round 14889 (w13, re-pointed by w4 on 31 December): the check after a re-apply asks whether the move touched this round.
//
// The first check re-applies a round onto a tip that moved in files the round does not touch. The round's own test then runs -
// 80 s for the rounds that need it - and in that time the tip moves again. The second check must ask the same question the
// first one did: does this move touch THIS round? A round whose test takes 80 s could not land at all at today's rate when the
// answer was the plain staleness rule.
//
// It went stale because it called land.stale_move_verdict, which no longer exists: the decision moved into move_touches_ours
// and became line-level (13055) and version-blind (14806). A guard that names a function the machinery has replaced does not
// pin anything - it just goes red on its own. So this one drives the decision that is really there, and pins the four answers
// the re-apply depends on. Getting any of them backwards is worse than the bug: one lands a real conflict, the other puts the
// refusal back.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

class Git:
    """Answers the three diff calls the decision makes, from a table: what moved, their ranges, our ranges."""
    def __init__(self, moved, theirs, ours):
        self.moved, self.theirs, self.ours = moved, theirs, ours
        self.calls = []
    def __call__(self, *a):
        class R:
            returncode = 0
            stdout = ''
            stderr = ''
        self.calls.append(list(a))
        r = R()
        if a[:2] == ('diff', '--name-only'):
            r.stdout = '\\n'.join(self.moved) + '\\n'
            return r
        if a[:2] == ('diff', '-U0') and len(a) > 2 and '..' in a[2]:
            r.stdout = self.theirs.get(a[-1], '')
            return r
        if a[:2] == ('diff', '-U0'):
            r.stdout = self.ours.get(a[-1], '')
            return r
        return r

def ask(moved, theirs=None, ours=None, files=None):
    g = Git(moved, theirs or {}, ours or {})
    return land.move_touches_ours('/tmp', 'base', 'tip', files, git=g), g

ours = ['docs/probe.js', 'tests/probe.test.cjs', 'package.json', land.LEDGER]
out = {}

# A a move in a path this round does not touch is not this round's business
out['untouched'] = ask(['docs/other.md'], files=ours)[0]
# B a move in a path this round touches, on the same lines, is
out['overlap'] = ask(['docs/probe.js'], theirs={'docs/probe.js': '@@ -1,3 +1,4 @@\\n a\\n b\\n c\\n'},
                     ours={'docs/probe.js': '@@ -2,2 +2,3 @@\\n x\\n y\\n'}, files=ours)[0]
# C the same path on lines that do not overlap merges cleanly, so it is not a conflict (13055)
out['apart'] = ask(['docs/probe.js'], theirs={'docs/probe.js': '@@ -1,3 +1,4 @@\\n a\\n'},
                   ours={'docs/probe.js': '@@ -40,3 +40,4 @@\\n z\\n'}, files=ours)[0]
# D the version and the ledger move under every landing and are resolved by the landing itself (14806)
out['resolved'] = ask(['package.json', land.LEDGER], files=ours)[0]
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should print its four decisions: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.equal(v.untouched, false,
  'a tip that moved in files this round does not touch must not count as touching it - that move is why the round is '
  + 're-applied rather than refused, and refusing it is what made an 80 s round unlandable');
assert.equal(v.overlap, true,
  'a move in a file this round touches, on the same lines, is this round\'s conflict - landing it would be worse than the wait');
assert.equal(v.apart, false,
  'and the same file on lines that do not overlap merges cleanly, so it is not a conflict: two bundle rounds both edit '
  + 'index.html and neither has to wait for the other');
assert.equal(v.resolved, false,
  'the version and the ledger are resolved by the landing itself - the version is written again on the tree this landing '
  + 'commits, the ledger is rebuilt from the tip - so a move in them is not a conflict either');

// The decision has to be the one the re-apply actually asks, or the four answers above pin nothing.
const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
assert.ok(/move_touches_ours\(\s*root,\s*args\.base,\s*_stale\[0\],\s*_ours\s*\)/.test(src),
  'the re-apply loop must ask move_touches_ours about this round\'s own files, not about staleness in general');
console.log('ok - the re-apply asks whether the move touched this round, and answers it four ways');
