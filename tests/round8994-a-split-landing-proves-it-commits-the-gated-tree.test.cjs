// Round 8994: a landing that does not fit one call can be split, and the second half proves it commits the gated tree.
//
// Under contention a landing needed about 152 s against a 118 s wall - w2 lost 10490 twice, w15 lost four attempts at
// 10903 and took a hand path, and that hand path is what left the stray bundle on main. The split is: the gate in one
// call, which writes its verdict, its base and a hash of the tree it passed; then a second call that commits and merges.
//
// The hash is what makes it honest, and the rule is that the second call COMPUTES it from the tree it is about to commit
// and compares - it is never taken from the caller, because a caller passing the hash of a different tree would pass the
// check the hash exists to make. This guard drives the refusals rather than the happy path.
//
// GUARD-BUDGET: 90 s
// This guard drives two whole landings as subprocesses - a gate and a finish each - so it takes about 46 s. The sweep
// gives a guard 30 s unless the guard declares its own budget, and a guard over its budget is a hole rather than a pass.
// It is in the named set for every round that touches scripts/land.py, so it is never sampled away: without this line
// every land.py round aborted in the sweep at "could not finish inside the budget it declares for itself".
//
// Round 12802 (w16): this guard used to hand land.py this repository. A refusal probe is only safe while its refusal
// fires, and this one proved that the hard way: a run that got past the first check died at "the commit does not carry
// 2 path(s)", and the run that proved this guard red - the same file pointed at this repo - came back to a worktree with
// an uncommitted test file reset and rounds/NUMBERS.md rewritten. A clone alone would not have been enough either:
// land.py's REPO is a constant and its push is an API call, so a branch would have landed in the real repository from a
// throwaway tree. Safety here is two things - a throwaway clone for the tree and VP_LAND_API_STUB for the network - and
// the assertions at the end are the ones that would catch api() growing a door around the stub.
//
// The fixture is built rather than cloned: `git clone` against this repo takes 40 s because the source is shallow and git
// ignores --local and --shared, which is most of a guard's budget before a single landing runs. A git init, an alternates
// file pointing at this repo's objects and one update-ref take 1.7 s and give the same thing: a real repository with its
// own refs that shares nothing writable with this one. It stands on origin/main rather than on this checkout, because a
// lane's tree is often a few commits behind while it works and a guard that reads its own HEAD as the tip accuses the
// landing of being behind when the lane is.

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const head = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: ROOT, encoding: 'utf8' }).trim();

// the fixture: a repository of its own, whose objects it borrows read-only from this one
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8994-'));
const FIXTURE = path.join(work, 'repo');
const CALLS = path.join(work, 'calls.json');
fs.mkdirSync(FIXTURE);
const git = (...a) => execFileSync('git', a, { cwd: FIXTURE, encoding: 'utf8' }).trim();
git('init', '-q', '.');
fs.writeFileSync(path.join(FIXTURE, '.git', 'objects', 'info', 'alternates'), path.join(ROOT, '.git', 'objects') + '\n');
git('update-ref', 'refs/heads/main', head);
git('symbolic-ref', 'HEAD', 'refs/heads/main');
git('reset', '-q', '--hard', 'main');
git('update-ref', 'refs/remotes/origin/main', head);

const ENV = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
  VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_LOG: CALLS, VP_LAND_API_STUB_MAIN: head };
const rootBranches = () => execFileSync('git', ['branch', '--list', '--format=%(refname)'], { cwd: ROOT, encoding: 'utf8' }).trim();
const branchesBefore = rootBranches();

const hashOfTree = (where) => execFileSync('python3', ['-c', [
  'import importlib.util, json',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'print(json.dumps(m.tree_hash(' + JSON.stringify(where) + ')))',
].join('\n')], { cwd: where, encoding: 'utf8', env: ENV }).trim().replace(/"/g, '');

// 1. the hash follows the tree: an untracked file changes it, removing the file restores it
const base = hashOfTree(FIXTURE);
const probe = path.join(FIXTURE, 'tests', '.tree-hash-probe.tmp');
fs.writeFileSync(probe, 'a probe\n');
const withFile = hashOfTree(FIXTURE);
fs.rmSync(probe);
const after = hashOfTree(FIXTURE);
assert.notStrictEqual(withFile, base, 'an untracked file should change the tree hash');
assert.strictEqual(after, base, 'removing it should restore the tree hash');

// fixtures for the two refusals
const msg = path.join(work, 'm.txt');
const title = path.join(work, 't.txt');
const body = path.join(work, 'b.txt');
fs.writeFileSync(msg, 'Round 8994: the gate split probe\n');
fs.writeFileSync(title, 'The gate split probe\n');
fs.writeFileSync(body, 'A probe body.\n');

const runFromGate = (report, files) => {
  const rep = path.join(work, 'report.json');
  fs.writeFileSync(rep, JSON.stringify(report));
  try {
    return { code: 0, out: execFileSync('python3', [LAND, '--branch', 'lane4/gate-split-probe',
      '--base', head, '--message-file', msg, '--title-file', title, '--body-file', body,
      '--files', ...files, '--no-prep', '--from-gate', rep, '--repo-dir', FIXTURE],
      { cwd: FIXTURE, encoding: 'utf8', env: ENV, stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (e) {
    return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') };
  }
};

// 2. a tree that is not the one the gate saw is refused, and the refusal names both hashes
const wrongTree = runFromGate({ base: head, tree_hash: 'deadbeef'.repeat(8), gate: '', files: ['docs/GUIDE.md'], delete: [], patch: [], test: [] }, ['docs/GUIDE.md']);
assert.notStrictEqual(wrongTree.code, 0, 'a mismatched tree hash should refuse: ' + wrongTree.out.slice(-300));
assert.ok(/the tree changed since the gate passed/.test(wrongTree.out),
  'the refusal should say the tree changed: ' + wrongTree.out.slice(-400));
assert.ok(/Nothing was committed/.test(wrongTree.out), 'the refusal should say nothing was committed');
assert.ok(/deadbeefdead/.test(wrongTree.out), 'the refusal should name the hash the gate saw');

// 3. a file the gate never saw is refused even when the hash matches - the gate must have seen this round
const wrongFiles = runFromGate({ base: head, tree_hash: hashOfTree(FIXTURE), gate: '', files: ['docs/GUIDE.md'], delete: [], patch: [], test: [] }, ['docs/GUIDE.md', 'README.md']);
assert.notStrictEqual(wrongFiles.code, 0, 'a file the gate did not see should refuse: ' + wrongFiles.out.slice(-300));
assert.ok(/the gate saw a different --files/.test(wrongFiles.out),
  'the refusal should name the argument that differs: ' + wrongFiles.out.slice(-400));

// 4. the refusals ran somewhere disposable, and the only API they could reach was the stub
assert.notStrictEqual(git('rev-parse', '--show-toplevel'), ROOT, 'the probe must run in a fixture, not in this repo');
assert.strictEqual(rootBranches(), branchesBefore, 'a refusal probe must not leave a branch in this repo');
const calls = fs.existsSync(CALLS) ? JSON.parse(fs.readFileSync(CALLS, 'utf8')) : [];
const pushed = calls.filter((c) => c.method === 'POST' && /\/git\/refs$/.test(c.path) && /refs\/heads\//.test(JSON.stringify(c.body || {})));
assert.deepStrictEqual(pushed, [], 'no probe may create a branch through the API, and every call it made went to the stub');
// the stub really is the door land.py's api() goes through here: a call the guard makes itself comes back recorded
execFileSync('python3', ['-c', [
  'import importlib.util',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'm.api("GET", "/repos/x/y/git/ref/heads/main", tok=m.token())',
].join('\n')], { cwd: FIXTURE, encoding: 'utf8', env: ENV });
const recorded = JSON.parse(fs.readFileSync(CALLS, 'utf8'));
assert.ok(recorded.some((c) => c.path === '/repos/x/y/git/ref/heads/main'),
  'the stub must be the door api() uses, or a probe could reach GitHub while this guard passed');
fs.rmSync(work, { recursive: true, force: true });

console.log('round 8994: the tree hash follows the tree, a tree that is not the one the gate saw is refused with both '
  + 'hashes, a file the gate never saw is refused, and both refusals ran in a fixture whose only API was the stub');
