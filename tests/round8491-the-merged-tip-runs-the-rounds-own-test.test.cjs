// Round 8491 (worker 4), tooling: after a re-applied landing merges, the round's own test runs on the merged tip.
//
// The re-apply commits the same bytes on a new base and merges without re-running the gate - the gate already passed
// on those bytes and re-running it is what lost the race. That leaves the merged state unproven, and worker 17 proved
// its own merged state by hand: fetched the tip, reset a worktree to it, ran the guard there. This is that, automatic,
// and it says when it did not run rather than leaving a reader to assume it did.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// land.py prints its own progress lines, so the machine-readable answer is the last line of stdout.
const py = (expr, env) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, env || {}) }).trim().split('\n').pop());

// A browser test is named as not run, never counted as passed, and a round with only browser tests says so.
const split = py('land.merged_tip_tests(["tests/a.test.cjs", "tests/b.browser.cjs"])');
assert.deepEqual(split[0], ['tests/a.test.cjs'], 'node tests are the ones a merged tip can run: ' + JSON.stringify(split));
assert.deepEqual(split[1], ['tests/b.browser.cjs'], 'and the browser test is named separately: ' + JSON.stringify(split));

// A real repository, because the worktree, the fetch and the exit code are what actually run.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round8491-'));
const git = (args) => execFileSync('git', args, { cwd: tmp, encoding: 'utf8' });
git(['init', '-q', '-b', 'main']);
fs.writeFileSync(path.join(tmp, 'good.test.cjs'),
  'const assert=require("node:assert/strict");assert.equal(1,1);console.log("good test ran in "+process.cwd());\n');
git(['add', '-A']);
git(['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'a tree with a passing test']);
const sha = git(['rev-parse', 'HEAD']).trim();

// The merged tip passes: the test runs in a worktree at that commit, not in the caller's tree.
const ok = py('land.verify_merged(' + JSON.stringify(tmp) + ', ' + JSON.stringify(sha) + ', ["good.test.cjs"], {})');
assert.equal(ok, true, 'a passing test on the merged tip returns true');
const worktrees = git(['worktree', 'list']).trim().split('\n').length;
assert.equal(worktrees, 1, 'and the worktree is removed again, so nothing is left behind: ' + worktrees);

// The merged tip fails: a test that fails at the merge returns false, because a merge that does not pass its own
// guard is a fix-forward, not a success.
fs.writeFileSync(path.join(tmp, 'bad.test.cjs'), 'throw new Error("the merged tip is broken");\n');
git(['add', '-A']);
git(['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'a tree with a failing test']);
const badSha = git(['rev-parse', 'HEAD']).trim();
const bad = py('land.verify_merged(' + JSON.stringify(tmp) + ', ' + JSON.stringify(badSha) + ', ["bad.test.cjs"], {})');
assert.equal(bad, false, 'a failing test on the merged tip returns false');

// And a round with only browser tests says it did not run, rather than reporting a silent success.
const none = py('land.verify_merged(' + JSON.stringify(tmp) + ', ' + JSON.stringify(sha) + ', ["x.browser.cjs"], {})');
assert.equal(none, null, 'a browser-only round returns None, which is "did not run" and not "passed"');
console.log('round8491: the merged tip runs the round own test, and says when it could not');
