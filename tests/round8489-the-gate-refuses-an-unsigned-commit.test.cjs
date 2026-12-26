// Round 8489 (worker 4), tooling: the gate refuses a branch that carries a commit GitHub will not show as Verified.
//
// Every landing here is a createCommitOnBranch call that GitHub signs, and land.py refuses to report one as landed
// unless the API says verified. A commit made by hand and pushed with git skips both checks and reaches main, and a
// signature cannot be added to it afterwards without rewriting every sha a round was proved against. So the check
// reads the commits about to be pushed and stops on any that is unsigned - and lets a signed or empty range through,
// because a gate that refuses everything gets switched off.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-signed-commits.py');
const verdict = (fixture) => JSON.parse(execFileSync('python3', ['-c',
  'import json, importlib.util as u; ' +
  'spec = u.spec_from_file_location("c", "scripts/check-signed-commits.py"); m = u.module_from_spec(spec); ' +
  'spec.loader.exec_module(m); ' +
  'ok, bad, why = m.verdict(' + JSON.stringify(fixture) + '.splitlines()); print(json.dumps([ok, bad, why]))'],
  { cwd: root, encoding: 'utf8' }));

// The decisions, by signature mark: only 'G' passes, and the sentence names the first unsigned commit.
const good = verdict('aaa111 G a signed commit\nbbb222 G another');
assert.equal(good[0], true, 'a fully signed range passes: ' + JSON.stringify(good));
assert.deepEqual(good[1], [], 'and names nothing as unsigned');
const none = verdict('aaa111 G a signed commit\nbbb222 N a commit made by hand');
assert.equal(none[0], false, 'a commit with no signature refuses the push');
assert.deepEqual(none[1], ['bbb222'], 'and names it: ' + JSON.stringify(none[1]));
assert.match(none[2], /bbb222/, 'the sentence names the first one: ' + none[2]);
assert.match(none[2], /no signature/, 'and says what is wrong with it: ' + none[2]);
assert.match(none[2], /scripts\/land\.py/, 'and says what to do instead: ' + none[2]);
for (const mark of ['B', 'U', 'E', 'X', 'Y']) {
  assert.equal(verdict('ccc333 ' + mark + ' something')[0], false, 'signature mark ' + mark + ' does not pass');
}
assert.equal(verdict('')[0], true, 'an empty range passes: nothing is being pushed');

// And on a real repository, because the format string and the exit code are what the gate actually runs.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round8489-'));
const git = (args) => spawnSync('git', args, { cwd: tmp, encoding: 'utf8' });
git(['init', '-q', '-b', 'main']);
git(['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'an unsigned commit']);
const unsigned = spawnSync('python3', [script, '--range', 'HEAD', '--repo-dir', tmp], { encoding: 'utf8' });
assert.equal(unsigned.status, 1, 'the gate exits non-zero on an unsigned commit: ' + unsigned.stdout + unsigned.stderr);
assert.match(unsigned.stdout, /not signed by a key GitHub recognises/, 'and says why: ' + unsigned.stdout);
const empty = spawnSync('python3', [script, '--range', 'HEAD..HEAD', '--repo-dir', tmp], { encoding: 'utf8' });
assert.equal(empty.status, 0, 'an empty range exits zero, so a clean branch is never blocked: ' + empty.stdout);
console.log('round8489: an unsigned commit is refused and a signed or empty range is not');
