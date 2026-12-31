// GUARD-BUDGET: 30 s
// Round 14806 (w13), from main and w14's 0 landings in 8 attempts: a move in package.json does not block the re-apply.
//
// Every round that declares a version touches package.json, and every landing's base moves while it waits for the lock. So the
// version-only path made the re-apply path unreachable for exactly the rounds that need it: the gate passes, the base moves,
// and the landing falls to "written against X and origin/main is at Y". The version is not merged line by line - it is written
// again on the tree this landing commits and asserted against the number it allocated (round 14792) - so a move in
// package.json is the one path the landing resolves itself. A move in any other path this round touches still blocks.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

// The function takes git, the way the rest of the file does, so the two cases are proved without building a repo.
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
        # the changed-line ranges: the same lines on both sides unless the case says otherwise
        r.stdout = self.ranges
        return r

ours = ['package.json', 'index.html']
out = {}
for name, moved, ranges in [
    ('version-only', ['package.json'], ''),
    ('real-overlap', ['index.html'], '@@ -1,3 +1,4 @@\\n a\\n b\\n c\\n'),
    ('untouched', ['docs/other.md'], ''),
]:
    hits = land.move_overlaps_ours('/tmp', 'base', 'tip', ours, git=Git(moved, ranges))
    out[name] = hits
print('RESULT ' + json.dumps(out))
`;

const py = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = py.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should print its result: ' + py.slice(-300));
const out = JSON.parse(m[1]);

assert.deepEqual(out['version-only'], [],
  'a move in package.json must not block the re-apply - every version-declaring round touches it, and the version is written '
  + 'again on the tree this landing commits and asserted there, so this is the one conflict the landing resolves itself');
assert.deepEqual(out['real-overlap'], ['index.html'],
  'a move in another path this round touches, on the same lines, still blocks - that conflict is real');
assert.deepEqual(out['untouched'], [],
  'a move in a path this round does not touch never blocked anything, and it still must not');

console.log('ok - a version-only move does not block the re-apply, and a real conflict still does');
