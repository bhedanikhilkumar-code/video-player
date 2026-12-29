#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 13961 (w4), tooling: the merge-retry re-apply moves the tree onto the tip first, and the re-apply budget fits the round.
//
// w22's 13944 re-applied onto 901a5606 while main was 5931b206: the prep resets to origin/main, and the local ref was as stale as
// the tree. 13221 fixed exactly this for the in-lock re-prep and the merge-retry path kept the hole. This drives the helper on a
// throwaway repository with a prep that resets to origin/main - it prints the stale base before the move and the tip after it - and
// asks the budget function what a round with bundles gets, and what the timeout sentence tells a lane to do.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo():
    d = tempfile.mkdtemp(prefix='round-retry-move-')
    g = lambda *a: sh('git', *a, cwd=d)
    g('init', '-q'); g('config', 'user.email', 'g@example.invalid'); g('config', 'user.name', 'g')
    open(os.path.join(d, 'thing.txt'), 'w').write('one\n')
    g('add', '-A'); g('commit', '-qm', 'A')
    a = g('rev-parse', 'HEAD').stdout.strip()
    open(os.path.join(d, 'thing.txt'), 'w').write('two\n')
    g('add', '-A'); g('commit', '-qm', 'B')
    b = g('rev-parse', 'HEAD').stdout.strip()
    # the local origin/main is what a prep resets to, and it is as stale as the tree: it points at the OLD base while the tip
    # is b - that is the shape w22's 13944 hit, and the reason a re-apply onto it applies onto the base already left behind
    g('update-ref', 'refs/remotes/origin/main', a)
    g('reset', '--hard', '-q', a)
    return d, a, b

PREP = 'git reset --hard -q origin/main && echo base $(git rev-parse HEAD) && echo files thing.txt'

def run_prep(d):
    r = sh('sh', '-c', PREP, cwd=d)
    base = ''
    for line in (r.stdout or '').splitlines():
        if line.startswith('base '):
            base = line.split()[1]
    return base

out = {}
d, a, b = repo()
out['stale_before_move'] = run_prep(d)
out['tip'] = b
has_move = hasattr(land, 'move_tree_onto')
out['has_move'] = has_move
if has_move:
    land.git_fetch = lambda *args, **kw: None
    land.move_tree_onto(d, b, 'said %s')
    out['after_move'] = run_prep(d)
else:
    out['after_move'] = None
sh('rm', '-rf', d)

files = lambda names: list(names)
out['budget_none'] = land.reapply_budget_for([]) if hasattr(land, 'reapply_budget_for') else None
out['budget_two'] = land.reapply_budget_for(['index.html', 'app-1.abcdef1234.js', 'app-2.abcdef1234.js', 'server/app.py']) if hasattr(land, 'reapply_budget_for') else None
out['budget_many'] = land.reapply_budget_for(['app-%d.abcdef1234.js' % i for i in range(1, 9)]) if hasattr(land, 'reapply_budget_for') else None

out['timeout_said'] = None
try:
    d2 = tempfile.mkdtemp(prefix='round-retry-budget-')
    plan, spent, err = land.run_reapply('sleep 5', d2, dict(os.environ), 1, files=['app-1.abcdef1234.js', 'app-2.abcdef1234.js'])
    out['timeout_said'] = err
    sh('rm', '-rf', d2)
except TypeError as e:
    out['timeout_said'] = 'TypeError: %s' % e
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
if (run.status !== 0) {
  console.log('FAIL the re-apply path could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
const src = fs.readFileSync(LAND, 'utf8');
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a prep that resets to origin/main lands on the stale base until the tree is moved', () => {
  assert.match(String(r.stale_before_move), /^[0-9a-f]{40}$/, 'the prep printed no base: ' + r.stale_before_move);
  assert.notEqual(r.stale_before_move, r.tip, 'the prep already printed the tip, so nothing was stale to prove');
});

check('the landing can move the tree onto the tip, and the same prep then applies onto it', () => {
  assert.equal(r.has_move, true, 'the landing has no move_tree_onto, so the retry path cannot move the tree');
  assert.equal(r.after_move, r.tip, 'after the move the prep still printed ' + r.after_move + ', not the tip');
});

check('the re-apply budget is scaled from the round\'s own bundles', () => {
  assert.equal(r.budget_none, 60, 'a round with no bundles gets ' + r.budget_none + ' s');
  assert.equal(r.budget_two, 90, 'a round with two bundles gets ' + r.budget_two + ' s');
  assert.equal(r.budget_many, 240, 'a round with eight bundles gets ' + r.budget_many + ' s, not the cap');
});

check('a killed re-apply says how much it needed', () => {
  assert.ok(r.timeout_said, 'the re-apply returned no error at all');
  assert.match(r.timeout_said, /--reapply-budget/, 'the timeout does not tell the lane what to pass: ' + r.timeout_said);
});

check('a round with no --prep is told that is what is missing', () => {
  assert.match(src, /was given no --prep, so a base that moved after the gate/,
    'the refusal does not say the round had no --prep');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
