// GUARD-BUDGET: 30 s
// Round 14889 (w13), from main and w24's four attempts: the check after a re-apply asks whether the move touched this round.
// Round 17546 (w29): the decision this guard drives is no longer a wrapper called stale_move_verdict - land.py answers
// the same question with move_touches_ours (line-level, with package.json and the ledger exempt), and the re-apply
// loop in main() calls it. The guard keeps both directions and asks the function the lander itself asks.
//
// The first check re-applies a round onto a tip that moved in files the round does not touch. The round's own test then runs -
// 80 s for the rounds that need it - and in that time the tip moves again. The second check used the plain staleness rule, so
// it refused the landing for a move nobody had asked about: a round whose test takes 80 s could not land at all at today's rate.
//
// The guard drives the decision itself, both ways: a move that touches none of the round's files says reapply, and a move that
// touches them says refuse. Getting this backwards either way is worse than the bug - one lands a real conflict, the other
// puts the refusal back.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

class Git:
    def __init__(self, moved, ranges):
        self.moved = moved
        self.ranges = ranges
    def __call__(self, *a):
        class R:
            returncode = 0
            stdout = ''
            stderr = ''
        r = R()
        if a[:2] == ('diff', '--name-only'):
            r.stdout = '\\n'.join(self.moved) + '\\n'
            return r
        r.stdout = self.ranges
        return r

ours = ['docs/probe.js', 'tests/probe.test.cjs']
def verdict(moved, ranges):
    return 'refuse' if land.move_touches_ours('/tmp', 'base', 'tip', ours, git=Git(moved, ranges)) else 'reapply'
out = {
  'untouched': verdict(['docs/other.md'], ''),
  'touched':   verdict(['docs/probe.js'], '@@ -1,3 +1,4@@\\n a\\n b\\n c\\n'),
}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should print its decision: ' + out.slice(-400));
const verdict = JSON.parse(m[1]);
assert.equal(verdict.untouched, 'reapply',
  'a tip that moved in files this round does not touch must be re-applied onto, not refused - the round has already been '
  + 're-applied once for exactly that reason, and the tip moves again while its own test runs');
assert.equal(verdict.touched, 'refuse',
  'and a tip that moved in a file this round touches is still a refusal - that conflict is real, and landing it would be worse '
  + 'than the wait');
console.log('ok - a re-apply refuses only a move that touches this round');
