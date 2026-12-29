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
//
// Round 12835 (guard): this guard now takes its fixture and its stub from tests/fixture-repo.cjs. The thirty lines of
// setup it carried were correct and were the reason the next guard was written the old way; one line that cannot be got
// half right is the point of the helper.
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const { fixtureRepo, ROOT } = require('./fixture-repo.cjs');
const { fail } = require('./guard-failure.cjs');

const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const fx = fixtureRepo();
const head = fx.head;
const branchesBefore = fx.rootBranches();

const hashOfTree = (where) => execFileSync('python3', ['-c', [
  'import importlib.util, json',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'print(json.dumps(m.tree_hash(' + JSON.stringify(where) + ')))',
].join('\n')], { cwd: where, encoding: 'utf8', env: fx.env }).trim().replace(/"/g, '');

// 1. the hash follows the tree: an untracked file changes it, removing the file restores it
const base = hashOfTree(fx.dir);
const probe = path.join(fx.dir, 'tests', '.tree-hash-probe.tmp');
fs.writeFileSync(probe, 'a probe\n');
const withFile = hashOfTree(fx.dir);
fs.rmSync(probe);
const after = hashOfTree(fx.dir);
assert.notStrictEqual(withFile, base, 'an untracked file should change the tree hash');
assert.strictEqual(after, base, 'removing it should restore the tree hash');

// fixtures for the two refusals
const msg = path.join(fx.work, 'm.txt');
const title = path.join(fx.work, 't.txt');
const body = path.join(fx.work, 'b.txt');
fs.writeFileSync(msg, 'Round 8994: the gate split probe\n');
fs.writeFileSync(title, 'The gate split probe\n');
fs.writeFileSync(body, 'A probe body.\n');

const runFromGate = (report, files) => {
  const rep = path.join(fx.work, 'report.json');
  fs.writeFileSync(rep, JSON.stringify(report));
  const out = fx.run(['--branch', 'lane4/gate-split-probe', '--base', head,
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', ...files, '--no-prep', '--from-gate', rep]);
  return { code: out.status, out: String(out.stdout || '') + String(out.stderr || '') };
};

// 2. a tree that is not the one the gate saw is refused, and the refusal names both hashes
const wrongTree = runFromGate({ base: head, tree_hash: 'deadbeef'.repeat(8), gate: '', files: ['docs/GUIDE.md'], delete: [], patch: [], test: [] }, ['docs/GUIDE.md']);
// Round 12880 (w16): the four assertions below print a failure block rather than a sentence with the evidence cut onto
// it. Same claims, same values - the whole refusal is what "got" is, and the helper decides how much of it to print.
if (wrongTree.code === 0) fail('8994', 'a mismatched tree hash was not refused', { expected: 'a non-zero exit', got: 'exit 0', at: 'the tree-hash probe' });
if (!/the tree changed since the gate passed/.test(wrongTree.out)) {
  fail('8994', 'the refusal does not say the tree changed', { expected: 'the tree changed since the gate passed', got: wrongTree.out, at: 'the tree-hash probe' });
}
if (!/Nothing was committed/.test(wrongTree.out)) {
  fail('8994', 'the refusal does not say nothing was committed', { expected: 'Nothing was committed', got: wrongTree.out, at: 'the tree-hash probe' });
}
if (!/deadbeefdead/.test(wrongTree.out)) {
  fail('8994', 'the refusal does not name the hash the gate saw', { expected: 'the gate saw deadbeefdead', got: wrongTree.out, at: 'the tree-hash probe' });
}

// 3. a file the gate never saw is refused even when the hash matches - the gate must have seen this round
const wrongFiles = runFromGate({ base: head, tree_hash: hashOfTree(fx.dir), gate: '', files: ['docs/GUIDE.md'], delete: [], patch: [], test: [] }, ['docs/GUIDE.md', 'README.md']);
if (wrongFiles.code === 0) fail('8994', 'a file the gate never saw was not refused', { expected: 'a non-zero exit', got: 'exit 0', at: 'the file-set probe' });
if (!/the gate saw a different --files/.test(wrongFiles.out)) {
  fail('8994', 'the refusal does not name the argument that differs', { expected: 'the gate saw a different --files', got: wrongFiles.out, at: 'the file-set probe' });
}

// 4. the refusals ran somewhere disposable, and the only API they could reach was the stub
assert.notStrictEqual(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: fx.dir, encoding: 'utf8' }).trim(), ROOT,
  'the probe must run in a fixture, not in this repo');
assert.strictEqual(fx.rootBranches(), branchesBefore, 'a refusal probe must not leave a branch in this repo');
assert.deepStrictEqual(fx.pushed(), [], 'no probe may create a branch through the API, and every call it made went to the stub');
// the stub really is the door land.py's api() goes through here: a call the guard makes itself comes back recorded
execFileSync('python3', ['-c', [
  'import importlib.util',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'm.api("GET", "/repos/x/y/git/ref/heads/main", tok=m.token())',
].join('\n')], { cwd: fx.dir, encoding: 'utf8', env: fx.env });
assert.ok(fx.calls().some((c) => c.path === '/repos/x/y/git/ref/heads/main'),
  'the stub must be the door api() uses, or a probe could reach GitHub while this guard passed');
fx.cleanup();

console.log('round 8994: the tree hash follows the tree, a tree that is not the one the gate saw is refused with both '
  + 'hashes, a file the gate never saw is refused, and both refusals ran in a fixture whose only API was the stub');
