// Round 13329 (w12): a finish whose merge was refused because main moved re-applied the round, ran the round's tests on
// the re-applied tree, and then ran them a third time on the merged tip. Those are the same bytes unless the merge itself
// changed a file - a merge commit's tree is the tree it merges - so w6's two 66 s guards cost 198 s against a lock that goes
// stale in 90 s. The comparison replaces the third run, and both hashes are printed so a reader sees why it skipped.
//
// Both directions are real merges in a real repository: a plain --no-ff merge gives the merged tip the tested tree, and a
// merge that adds a file gives it a different one.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'treecmp-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'README.md'), 'base\n');
  git('add', '.'); git('commit', '-qm', 'the base');
  git('branch', '-M', 'main');
  git('checkout', '-qb', 'round');
  fs.writeFileSync(path.join(dir, 'round.txt'), 'the round\n');
  git('add', '.'); git('commit', '-qm', 'the round');
  const tested = git('rev-parse', 'HEAD');
  git('checkout', '-q', 'main');
  return { dir, git, tested };
}

function drive(dir, mergeSha, testedSha) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
called = []
m.verify_merged = lambda root, merge_sha, tests, env: called.append(merge_sha)
out = m.verify_merged_if_tree_changed(${JSON.stringify(dir)}, ${JSON.stringify(mergeSha)}, ${JSON.stringify(testedSha)}, [], {})
print(json.dumps({"called": called, "returned": out}))
`;
  const file = path.join(os.tmpdir(), 'treecmp-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  const json = JSON.parse(out.trim().split('\n').pop());
  json.stdout = out;
  return json;
}

// 1. a plain merge: the merged tip carries the tested tree, so the tests do not run again, and the line prints both hashes
{
  const { dir, git, tested } = repo();
  git('merge', '--no-ff', '-q', '-m', 'merge the round', 'round');
  const merge = git('rev-parse', 'HEAD');
  const out = drive(dir, merge, tested);
  assert.deepEqual(out.called, [], 'the tests are not run again when the merged tip carries the tested tree (' + JSON.stringify(out.called) + ')');
  const mergedTree = git('rev-parse', 'HEAD^{tree}').slice(0, 12);
  assert.match(out.stdout, new RegExp(mergedTree + ' = ' + mergedTree), 'the line prints both tree hashes and they are equal (' + out.stdout.slice(-300) + ')');
  assert.match(out.stdout, /so they were not run again on it/, 'and it says why it skipped (' + out.stdout.slice(-300) + ')');
}

// 2. a merge that adds a file: the merged tip's tree is not the tested one, so the tests run again
{
  const { dir, git, tested } = repo();
  git('merge', '--no-ff', '--no-commit', '-q', 'round');
  fs.writeFileSync(path.join(dir, 'resolution.txt'), 'added by the merge\n');
  git('add', '.'); git('commit', '-qm', 'merge the round and add the resolution');
  const merge = git('rev-parse', 'HEAD');
  const out = drive(dir, merge, tested);
  assert.deepEqual(out.called, [merge], 'the tests run again when the merge changed the tree (' + JSON.stringify(out.called) + ')');
  assert.match(out.stdout, /so the round's tests run again on the merge/, 'and it says so (' + out.stdout.slice(-300) + ')');
  assert.notEqual(git('rev-parse', 'HEAD^{tree}'), git('rev-parse', tested + '^{tree}'), 'the two trees really are different');
}

console.log('PASS the merged tip is re-tested only when its tree differs from the one the tests passed on, and the skip prints both hashes');
