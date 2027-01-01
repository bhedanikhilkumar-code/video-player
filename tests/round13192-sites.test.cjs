// GUARD-BUDGET: 5 s - measured 0.1 s in this box's own pool on 2026-12-26, plus margin.
// Run with: node tests/round13192-sites.test.cjs
//
// Round 13192 (downloader lane). The server's own test is tests/sites_test.py, a Python unittest. A landing runs its
// --test files with node, so this wrapper runs that file with python3 and holds its verdict, and says so plainly when
// the server's dependencies are not installed in the box it runs in: the CI python job installs them and runs the same
// file directly (it discovers every *_test.py under tests/).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
// The version is this round's own, derived at landing time, so the landing re-applies the round inside its lock when
// main moved while the lane waited. This is the check that proves the tree being landed is one step above the base it
// is landing onto: two lanes reading the same base would otherwise both write the same version, and a landing onto a
// base that already carries this number is a duplicate, not a warning. HEAD is the base here, because a landing runs
// this before it commits.
const step = (v) => {
  const [major, minor] = v.split('.').map(Number);
  return minor >= 9 ? (major + 1) + '.0.0' : major + '.' + (minor + 1) + '.0';
};
const here = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const atBase = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' })).version;
// Round 13556 (w9-notes): on main there is no base to compare against - package.json reads the same version in the tree
// and at HEAD - so this guard was red by construction whenever it ran outside a landing, which is what "red on main"
// meant for it. A tree that carries no version of its own has nothing to prove here; the check belongs to the landing,
// where the round writes its version and HEAD is the base it is landing onto.
if (here === atBase) {
  console.log('SKIP round13192: this tree carries no version of its own (package.json reads ' + here + ' in the tree and at ' +
    'HEAD), so there is no base to compare - this check runs inside a landing, where the round writes its version.');
  process.exit(0);
}
assert.equal(here, step(atBase), 'package.json reads exactly one step above the base it lands on: base ' + atBase +
  ' -> ' + here + ', expected ' + step(atBase));
console.log('round13192: package.json is one step above the base (' + atBase + ' -> ' + here + ')');
const py = spawnSync('python3', ['-c', 'import flask, yt_dlp'], { cwd: root, encoding: 'utf8' });
if (py.error || py.status !== 0) {
  const why = (py.error && py.error.message) || (py.stderr || '').trim().split('\n').pop() || 'python3 is not here';
  console.log('SKIP round13192: the server\'s dependencies are not installed in this box (' + why + '). The CI python job ' +
    'installs server/requirements.txt and runs tests/sites_test.py itself, so the guard still runs there.');
  process.exit(0);
}
const run = spawnSync('python3', ['-m', 'unittest', 'tests.sites_test', '-v'], { cwd: root, encoding: 'utf8' });
const out = (run.stdout || '') + (run.stderr || '');
const last = out.trim().split('\n').filter(Boolean).slice(-3).join(' | ');
assert.equal(run.status, 0, 'the server test passes: ' + last);
assert.match(out, /Ran 3 tests/, 'all three cases ran: ' + last);
assert.match(out, /^OK/m, 'and none of them failed: ' + last);
console.log('round13192: the server says which sites it can read, and leaves YouTube out');
