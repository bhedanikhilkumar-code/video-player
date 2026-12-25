// GUARD-BUDGET: 20 s - it builds one throwaway repo with an unnumbered merge and a numbered round, and runs the audit.
//
// Round 12968 (w4): an unnumbered landing is not a hole.
//
// The ledger audit used to return every unnumbered landing older than the base as a missing row, prefixed repair:unnamed,
// and print the same ten shas on every landing. Nobody can act on that: a row needs a number, and those commits have none
// to give. This guard holds the new classification - counted once, not listed, not returned as missing - and holds the case
// that IS the landing's own: a numbered round that landed with no row is still a hole and is still returned.
//
// It has to fail on the tree before the change, where the unnumbered merge comes back inside the returned list.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile

root = sys.argv[1]
work = tempfile.mkdtemp(prefix='unnumbered-')
def git(*args):
    out = subprocess.run(['git'] + list(args), cwd=work, capture_output=True, text=True)
    if out.returncode != 0:
        raise SystemExit('git %s failed: %s' % (' '.join(args), out.stderr[-300:]))
    return out.stdout

def write(rel, body):
    full = os.path.join(work, rel)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    io.open(full, 'w', encoding='utf-8', newline='\n').write(body)

git('init', '-q', '-b', 'main')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
write('rounds/NUMBERS.md', '# Round numbers\n\n| 10037 | worker 8 | 2026-12-17 | 10037 (worker 8): the mini dock |\n')
git('add', '-A'); git('commit', '-q', '-m', 'base with a ledger')
# an unnumbered landing: a branch and a merge whose subject and round commit both name no number
git('checkout', '-q', '-b', 'side')
write('side.txt', 'work\n')
git('add', '-A'); git('commit', '-q', '-m', 'the mini dock gets out of the way')
git('checkout', '-q', 'main')
git('merge', '-q', '--no-ff', 'side', '-m', 'Merge pull request: the mini dock gets out of the way')
# the base this landing runs on is after the unnumbered merge, so that merge is older than the base
write('after.txt', 'x\n')
git('add', '-A'); git('commit', '-q', '-m', 'a commit after the unnumbered merge')
base = git('rev-parse', 'HEAD').strip()

spec = importlib.util.spec_from_file_location('landmod', os.path.join(root, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def audit(extra=None):
    if extra:
        extra()
    git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD').strip())
    buf = io.StringIO()
    was = os.getcwd()
    os.chdir(work)
    try:
        with contextlib.redirect_stdout(buf):
            got = land.report_ledger_gaps(work, base)
    finally:
        os.chdir(was)
    return got, buf.getvalue()

# 1. only the unnumbered merge: nothing is missing, and it is counted rather than listed
missing_only_unnumbered, out1 = audit()

# 2. a numbered round that landed with no row: that one IS a hole and is returned
def land_a_numbered_round():
    write('round.txt', 'work\n')
    git('add', '-A'); git('commit', '-q', '-m', 'Round 12999 (w4): a round that landed with no row')
missing_with_hole, out2 = audit(land_a_numbered_round)

# 3. an unnumbered merge that lands AFTER the base: that one is the landing's own and must still block
def land_an_unnumbered_merge():
    git('checkout', '-q', '-b', 'late')
    write('late.txt', 'work\n')
    git('add', '-A'); git('commit', '-q', '-m', 'a late change with no number')
    git('checkout', '-q', 'main')
    git('merge', '-q', '--no-ff', 'late', '-m', 'Merge pull request: a late change with no number')
missing_in_window, out3 = audit(land_an_unnumbered_merge)
# the decision the caller takes, from the same function the caller uses
block1 = land.failing_holes(missing_only_unnumbered)
block3 = land.failing_holes(missing_in_window)
block2 = land.failing_holes(missing_with_hole)

print(json.dumps({'one': missing_only_unnumbered, 'two': missing_with_hole,
                  'three': missing_in_window, 'block1': block1, 'block2': block2, 'block3': block3,
                  'out1': out1, 'out2': out2, 'out3': out3}))
`;

const run = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8', timeout: 15000 });
assert.equal(run.status, 0, 'the audit ran against a throwaway repo: ' + (run.stderr || '').slice(-600));
const out = JSON.parse(run.stdout.trim().split('\n').pop());

// the unnumbered landing is a category, not a defect: not returned, not listed, counted once
assert.deepEqual(out.one, [], 'an unnumbered landing older than the base is not returned as a missing row: '
  + JSON.stringify(out.one));
assert.match(out.out1, /unnumbered landing\(s\) older than this base/, 'it is counted in its own line: ' + JSON.stringify(out.out1));
assert.doesNotMatch(out.out1, /repair:unnamed/, 'and it is not listed by sha any more: ' + JSON.stringify(out.out1));
assert.doesNotMatch(out.out1, /have NO ROW/, 'and it is not called a hole: ' + JSON.stringify(out.out1));

// ACCEPT: a numbered round that landed with no row is still a hole, and is still returned
assert.deepEqual(out.two, ['12999'], 'a numbered round with no row is still a missing row: ' + JSON.stringify(out.two));
assert.match(out.out2, /have NO ROW/, 'and it is still called one: ' + JSON.stringify(out.out2));
assert.match(out.out2, /12999/);

// the category change must not turn a real hole into a comment: the in-window unnumbered merge still blocks the landing
const unnamedInWindow = out.three.filter((m) => m.startsWith('unnamed:'));
assert.equal(unnamedInWindow.length, 1,
  'an unnumbered merge inside the window is still returned as a hole: ' + JSON.stringify(out.three));
assert.deepEqual(out.block1, [], 'nothing behind the base blocks a landing: ' + JSON.stringify(out.block1));
assert.deepEqual(out.block3, out.three, 'the in-window unnumbered merge blocks through failing_holes: ' + JSON.stringify(out.block3));
assert.deepEqual(out.block2, ['12999'], 'and a numbered round with no row blocks the same way: ' + JSON.stringify(out.block2));

console.log('round 12968: an unnumbered landing behind the base is a category, one inside the window still blocks, and a numbered round with no row is still a hole');
