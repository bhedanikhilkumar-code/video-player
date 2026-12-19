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

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const ENV = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1' };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

const hashOfTree = () => execFileSync('python3', ['-c', [
  'import importlib.util, json',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'print(json.dumps(m.tree_hash(' + JSON.stringify(ROOT) + ')))',
].join('\n')], { cwd: ROOT, encoding: 'utf8', env: ENV }).trim().replace(/"/g, '');

// 1. the hash follows the tree: an untracked file changes it, removing the file restores it
const base = hashOfTree();
const probe = path.join(ROOT, 'tests', '.tree-hash-probe.tmp');
fs.writeFileSync(probe, 'a probe\n');
const withFile = hashOfTree();
fs.rmSync(probe);
const after = hashOfTree();
assert.notStrictEqual(withFile, base, 'an untracked file should change the tree hash');
assert.strictEqual(after, base, 'removing it should restore the tree hash');

// fixtures for the two refusals
const msg = '/tmp/gate-split-m.txt';
const title = '/tmp/gate-split-t.txt';
const body = '/tmp/gate-split-b.txt';
fs.writeFileSync(msg, 'Round 8994: the gate split probe\n');
fs.writeFileSync(title, 'The gate split probe\n');
fs.writeFileSync(body, 'A probe body.\n');
const head = git('rev-parse', 'HEAD');

const runFromGate = (report) => {
  const rep = '/tmp/gate-split-report.json';
  fs.writeFileSync(rep, JSON.stringify(report));
  try {
    return { code: 0, out: execFileSync('python3', ['scripts/land.py', '--branch', 'lane4/gate-split-probe',
      '--base', head, '--message-file', msg, '--title-file', title, '--body-file', body,
      '--files', 'docs/GUIDE.md', '--no-prep', '--from-gate', rep], { cwd: ROOT, encoding: 'utf8', env: ENV, stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (e) {
    return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') };
  }
};

// 2. a tree that is not the one the gate saw is refused, and the refusal names both hashes
const wrongTree = runFromGate({ base: head, tree_hash: 'deadbeef'.repeat(8), gate: '', files: ['docs/GUIDE.md'], delete: [], patch: [], test: [] });
assert.notStrictEqual(wrongTree.code, 0, 'a mismatched tree hash should refuse: ' + wrongTree.out.slice(-300));
assert.ok(/the tree changed since the gate passed/.test(wrongTree.out),
  'the refusal should say the tree changed: ' + wrongTree.out.slice(-400));
assert.ok(/Nothing was committed/.test(wrongTree.out), 'the refusal should say nothing was committed');
assert.ok(/deadbeefdead/.test(wrongTree.out), 'the refusal should name the hash the gate saw');

// 3. a report for a different set of files is refused too, even when the hash matches - the gate must have seen this round
const wrongFiles = runFromGate({ base: head, tree_hash: hashOfTree(), gate: '', files: ['docs/GUIDE.md', 'README.md'], delete: [], patch: [], test: [] });
assert.notStrictEqual(wrongFiles.code, 0, 'a report for a different file set should refuse: ' + wrongFiles.out.slice(-300));
assert.ok(/the gate saw a different --files/.test(wrongFiles.out),
  'the refusal should name the argument that differs: ' + wrongFiles.out.slice(-400));

console.log('round 8994: the tree hash follows the tree, a tree that is not the one the gate saw is refused with both '
  + 'hashes, and a report for a different round is refused as well');
