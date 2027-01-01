// Round 8567 (worker 4, from main). The sweep ran node guards and only COUNTED browser guards, so a .browser.cjs guard was
// enforced on the rounds that happened to name it - the toast pixels, the stall ladder, the keyboard reservation and the dock cap
// all came out of that hole in one night. The sweep now runs a deterministic sample of them, ordered by the sha1 of each path so
// the same tree brings the same guards.
//
// The fixture is a tree of its own: three browser guards that exit without a browser and one node guard, so this measures what the
// sweep does with a tree rather than what one guard asserts. Two of the three must run, the third must be reported as left, the red
// one must be named if the sample picks it, and the exit code must follow the reds.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep8567-'));
fs.mkdirSync(path.join(tmp, 'tests'));
const write = (name, body) => fs.writeFileSync(path.join(tmp, 'tests', name), body);
// The fixture is a git repository with two commits, because recency comes from the commit that added each guard: aaa and ccc are
// older, bbb is newest. A tree that is not a repository would only ever exercise the hash rotation.
const git = (...a) => execFileSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...a], { cwd: tmp, encoding: 'utf8' });
// The commit dates are set a day apart: %ct has one-second resolution, and two commits in the same second left the newest guard
// tied with an older one - which is a fact about the fixture, not about the selection.
const commit = (msg, when) => execFileSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', 'commit', '-qm', msg],
  { cwd: tmp, env: Object.assign({}, process.env, { GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when }) });
execFileSync('git', ['init', '-q'], { cwd: tmp });
write('aaa.browser.cjs', 'console.log("PASS aaa");\n');
write('ccc.browser.cjs', 'console.log("PASS ccc");\n');
write('one.test.cjs', 'console.log("PASS the node guard");\n');
git('add', '.');
commit('older guards', '2026-12-15T00:00:00+00:00');
write('bbb.browser.cjs', 'console.log("the bbb guard says no");\nprocess.exit(1);\n');
git('add', '.');
commit('the newest guard', '2026-12-16T00:00:00+00:00');
// A guard git has never seen has no add commit, so it can only come from the hash rotation - which is what the fourth guard is for.
write('ddd.browser.cjs', 'console.log("PASS ddd");\n');

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
const names = ['aaa.browser.cjs', 'ccc.browser.cjs'];
const expectedRotation = names.slice().sort((a, b) => (sha1(a) < sha1(b) ? -1 : sha1(a) > sha1(b) ? 1 : 0))[0];

let code = 0;
// Round 13656 (w9-notes): the sweep keeps its counter in a file now (round 13269), so a run without an explicit offset
// starts wherever the last run on this box left it. The fixture pins the file into its own tree and names the offset, so
// this guard measures the order the sweep promises rather than the counter's history on the box it happens to run on.
const OFFSET = path.join(tmp, 'browser-offset.json');
const sweep = (sample, offset) => {
  const args = [path.join(root, 'scripts', 'sweep-guards.py'), '--root', tmp, '--json',
    '--browser-sample', String(sample), '--browser-jobs', '1', '--timeout', '30'];
  if (offset !== undefined) args.push('--browser-offset', String(offset));
  try {
    return { json: JSON.parse(execFileSync('python3', args, { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_BROWSER_OFFSET_FILE: OFFSET }) })), code: 0 };
  } catch (e) {
    return { json: JSON.parse(String(e.stdout || '')), code: e.status };
  }
};
const wide = sweep(4);
const r = wide.json;
code = wide.code;

assert.equal(r.browser_exist, 4, 'every browser guard in the tree is counted: ' + JSON.stringify(r.browser_exist));
assert.equal(r.browser_ran, 4, 'the sample size is what runs: ' + JSON.stringify(r.browser_ran));
assert.equal(r.browser_left, 0, 'and nothing is left when the sample covers the tree: ' + JSON.stringify(r.browser_left));
// Round 13656 (w9-notes): the printed rule moved from "newest by the commit that added" to "a slice of the stable
// browser order (newest first, then the sha1 of the path), advanced by a counter ... so N runs cover every guard in N
// slices". The property this assertion exists for is that the rule is printed and that it is a stable order, so it asks
// for the stable order and its two keys - the sentence around them is free to keep explaining itself.
assert.match(r.browser_sample_rule, /stable browser order \(newest first, then the sha1 of the path\)/, 'the rule the sample used is printed: ' + JSON.stringify(r.browser_sample_rule));
assert.deepEqual(r.browser_newest, ['bbb.browser.cjs', 'aaa.browser.cjs', 'ccc.browser.cjs'],
  'the newest by add commit come first, ties broken by name: ' + JSON.stringify(r.browser_newest));
assert.deepEqual(r.browser_rotation, ['ddd.browser.cjs'],
  'and a guard git has never seen comes from the rotation: ' + JSON.stringify(r.browser_rotation));
assert.equal(code, 1, 'a red browser guard in the sample fails the sweep');
assert.ok(r.browser_red.some((x) => /bbb\.browser\.cjs$/.test(x.guard)), 'and is named: ' + JSON.stringify(r.browser_red));

const small = sweep(2);
assert.deepEqual(small.json.browser_newest, ['bbb.browser.cjs', 'aaa.browser.cjs'],
  'a smaller sample keeps the newest: ' + JSON.stringify(small.json.browser_newest));
assert.deepEqual(small.json.browser_rotation, [], 'with no capacity left for the rotation: ' + JSON.stringify(small.json.browser_rotation));
assert.equal(small.json.browser_left, 2, 'and the rest are reported as left, not as passing: ' + JSON.stringify(small.json.browser_left));

const again = sweep(4, 0).json;
assert.deepEqual(again.browser_newest, r.browser_newest, 'the same tree at the same offset brings the same newest half');
assert.deepEqual(again.browser_rotation, r.browser_rotation, 'and the same rotation, so a night is comparable with the one before it');
// The slice is what the counter moves, and the tree is only the order it moves through: one step of the counter starts the
// sample one guard further on and still runs the whole tree.
const moved = sweep(4, 1).json;
assert.deepEqual(moved.browser_newest, ['aaa.browser.cjs', 'ccc.browser.cjs', 'bbb.browser.cjs'],
  'one step of the counter moves the slice by one guard: ' + JSON.stringify(moved.browser_newest));
assert.equal(moved.browser_ran, 4, 'and the same number of guards runs: ' + JSON.stringify(moved.browser_ran));
assert.ok(fs.existsSync(OFFSET), 'the counter is a file, so it outlives the shell that wrote it');

console.log('round8567: the sweep runs a deterministic sample of browser guards and prints all five numbers');
