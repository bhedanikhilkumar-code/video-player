// GUARD-BUDGET: 25 s - it builds one throwaway repo with two commits and runs the base pass over three guards.
//
// Round 12958 (w4): the base says which reds it already had.
//
// The guard stage waived every red the landing did not edit, on the assumption that the base was red too. A round that
// changes land.py breaks guards that name land.py without editing them, and that is the case the waiver waved through.
// This guard measures the waiver: it builds a repo whose base and head disagree about which guards pass, runs the real
// guards_failing_on_base against it, and holds the split the gate takes its decision from.
//
// It has to fail on the tree before the repair, where guards_failing_on_base does not exist and every red is waived.
//
// The ACCEPT cases are the ones that keep a gate usable: an inherited red does not refuse, a fixed guard is reported, and
// a base that cannot be measured reports every failure as inherited rather than as caused - the weaker claim, said out
// loud, because the alternative is a gate that invents a refusal out of a worktree it could not create.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile

root = sys.argv[1]
spec = importlib.util.spec_from_file_location('landmod', os.path.join(root, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

work = tempfile.mkdtemp(prefix='samplerbase-')
def git(*args, **kw):
    out = subprocess.run(['git'] + list(args), cwd=work, capture_output=True, text=True)
    if out.returncode != 0 and not kw.get('soft'):
        raise SystemExit('git %s failed: %s' % (' '.join(args), out.stderr[-400:]))
    return out.stdout

def write(rel, body):
    full = os.path.join(work, rel)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with io.open(full, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(body)

RED = "process.exit(1);\n"
GREEN = "process.exit(0);\n"

git('init', '-q', '-b', 'main')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
# the base: A is red, B is green, C is red
write('tests/guard-a.test.cjs', RED)
write('tests/guard-b.test.cjs', GREEN)
write('tests/guard-c.test.cjs', RED)
git('add', '-A'); git('commit', '-q', '-m', 'base')
base = git('rev-parse', 'HEAD').strip()
# the head: A still red (inherited), B now red (caused), C now green (fixed), D is new and red (caused, it never existed)
write('tests/guard-b.test.cjs', RED)
write('tests/guard-c.test.cjs', GREEN)
write('tests/guard-d.test.cjs', RED)
git('add', '-A'); git('commit', '-q', '-m', 'head')

out = {}
rels = ['tests/guard-a.test.cjs', 'tests/guard-b.test.cjs', 'tests/guard-c.test.cjs', 'tests/guard-d.test.cjs']
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    red, unmeasured, killed = land.guards_failing_on_base(work, base, rels)
out['base_red'] = sorted(red or [])
out['unmeasured'] = sorted(unmeasured or [])
# a wall of zero measures nothing and says so instead of pretending the guards are green
_none_red, _none_un, _none_killed = land.guards_failing_on_base(work, base, rels, wall=0)
out['wall0_red'] = sorted(_none_red or [])
out['wall0_unmeasured'] = sorted(_none_un or [])
failed = ['tests/guard-a.test.cjs', 'tests/guard-b.test.cjs', 'tests/guard-d.test.cjs']
caused, inherited, fixed = land.split_guard_failures(failed, red, ['tests/guard-c.test.cjs'])
out['caused'] = caused
out['inherited'] = inherited
out['fixed'] = fixed
# the weaker claim: a base that cannot be measured waives nothing into "caused"
c2, i2, f2 = land.split_guard_failures(failed, None, ['tests/guard-c.test.cjs'])
out['unmeasured_caused'] = c2
out['unmeasured_inherited'] = i2
# and a base that does not exist as a worktree at all
try:
    _b_red, _b_un, _b_killed = land.guards_failing_on_base(work, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', rels)
    out['bad_base'] = _b_red is None
except land.BaseTreeUnavailable:
    out['bad_base'] = True
out['worktrees_left'] = [l for l in git('worktree', 'list', '--porcelain').splitlines() if l.startswith('worktree ')]
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8', timeout: 20000 });
assert.equal(run.status, 0, 'the base pass ran against a throwaway repo: ' + (run.stderr || '').slice(-600));
const out = JSON.parse(run.stdout.trim().split('\n').pop());

// the base run measures the base, not the head: A and C are red there, B is not
assert.deepEqual(out.base_red, ['tests/guard-a.test.cjs', 'tests/guard-c.test.cjs'],
  'the base pass reports the guards that are red at the base: ' + JSON.stringify(out.base_red));

// the split the gate takes its decision from
assert.deepEqual(out.caused, ['tests/guard-b.test.cjs', 'tests/guard-d.test.cjs'],
  'a guard that passes at the base and fails here is caused, including one that did not exist at the base: '
  + JSON.stringify(out.caused));
assert.deepEqual(out.inherited, ['tests/guard-a.test.cjs'],
  'a guard that fails at the base too is inherited: ' + JSON.stringify(out.inherited));
assert.deepEqual(out.fixed, ['tests/guard-c.test.cjs'],
  'a guard the landing edits that was red at the base and is green here is fixed: ' + JSON.stringify(out.fixed));

// ACCEPT: no base means no refusal invented from it
assert.deepEqual(out.unmeasured_caused, [], 'an unmeasured base causes no refusal: ' + JSON.stringify(out.unmeasured_caused));
assert.deepEqual(out.unmeasured_inherited, ['tests/guard-a.test.cjs', 'tests/guard-b.test.cjs', 'tests/guard-d.test.cjs'],
  'an unmeasured base reports every failure as inherited: ' + JSON.stringify(out.unmeasured_inherited));
assert.equal(out.bad_base, true, 'a base that cannot be checked out is reported as unmeasurable rather than as red');
assert.deepEqual(out.unmeasured, [], 'nothing is left unmeasured when there is time for every guard: ' + JSON.stringify(out.unmeasured));
assert.deepEqual(out.wall0_red, ['tests/guard-a.test.cjs', 'tests/guard-c.test.cjs'],
  'a wall of zero still measures every guard alone, so the base reds are named: ' + JSON.stringify(out.wall0_red));
assert.equal(out.wall0_unmeasured.length, 0,
  'the second pass measures every guard the wall did not reach, so nothing is left unmeasured: ' + JSON.stringify(out.wall0_unmeasured));

// the pass leaves no worktree behind: a temp tree per landing that is never removed fills the box
assert.equal(out.worktrees_left.length, 1,
  'the pass removes the worktree it created, leaving only the repo itself: ' + JSON.stringify(out.worktrees_left));

console.log('round 12958: the base pass splits caused from inherited, keeps the fixed bucket, and leaves no worktree behind');
