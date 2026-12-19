// Round 8494 (worker 4), tooling: a bundle round has to say how it re-applies itself, and the tool checks it.
//
// Every bundle round rewrites index.html and renames app-1, so a merge that lands while the lane is preparing touches
// the same two files: the conflict is certain rather than unlucky. Three rounds in one evening died to that window
// while every lane knew about it, which is the case for checking a rule instead of remembering it. A landing that
// touches index.html or app-1*.js without --prep is now refused before anything is committed, and --no-prep is the
// one-word escape for a lane that will re-apply by hand.
//
// Round 12809 (w16): this guard handed land.py this repository, with a branch name of its own and no --check-only and no
// stub - a complete landing invocation, so the only thing between it and a pushed branch was the bundle refusal firing.
// Round 8994 in the same state came back from one red run with an uncommitted file reset and rounds/NUMBERS.md rewritten
// in this repo, and the refusal that stopped it was luck rather than design. The probe runs in a fixture now, with
// VP_LAND_API_STUB as the only door to the network, and the last two assertions are what keep it there: no branch in
// this repo, and no POST to /repos/*/git/refs for a refs/heads ref is recorded by the stub.
//
// The fixture is built with git init plus an alternates file rather than cloned: git clone copies 320 MB in 40 s here
// because the source is shallow, and a git init, an alternates line and one update-ref take 1.7 s.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const STUB = path.join(root, 'tests', 'fixtures', 'land-api-stub.py');
const head = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8494-'));
const FIXTURE = path.join(work, 'repo');
const CALLS = path.join(work, 'calls.json');
fs.mkdirSync(FIXTURE);
const git = (...a) => execFileSync('git', a, { cwd: FIXTURE, encoding: 'utf8' }).trim();
git('init', '-q', '.');
fs.writeFileSync(path.join(FIXTURE, '.git', 'objects', 'info', 'alternates'), path.join(root, '.git', 'objects') + '\n');
git('update-ref', 'refs/heads/main', head);
git('symbolic-ref', 'HEAD', 'refs/heads/main');
git('reset', '-q', '--hard', 'main');
git('update-ref', 'refs/remotes/origin/main', head);

const ENV = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
  VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_LOG: CALLS, VP_LAND_API_STUB_MAIN: head };
const rootBranches = () => execFileSync('git', ['branch', '--list', '--format=%(refname)'], { cwd: root, encoding: 'utf8' }).trim();
const branchesBefore = rootBranches();

const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: FIXTURE, encoding: 'utf8', env: ENV }).trim().split('\n').pop());

// Which files make a landing a bundle round.
assert.deepEqual(py('land.needs_prep(["index.html", "docs/x.md"])'), ['index.html'], 'index.html is a bundle file');
assert.deepEqual(py('land.needs_prep(["app-1.abc1234567.js"])'), ['app-1.abc1234567.js'], 'and so is the bundle itself');
assert.deepEqual(py('land.needs_prep(["docs/x.md", "tests/a.test.cjs"])'), [], 'a docs or test landing is not one');
assert.deepEqual(py('land.needs_prep(["src/app-thing.js"])'), [], 'only a top-level app-N bundle counts, not any app- name');
// Every bundle number, not just app-1: round 9961 edited and relinked app-3, and a rule that named app-1 waved it
// through. The deletion side counts too, because a relink removes the bundle it replaces.
assert.deepEqual(py('land.needs_prep(["index.html", "app-3.abc1234567.js"])'), ['index.html', 'app-3.abc1234567.js'],
  'a second bundle in the same tree is a bundle round: ' + JSON.stringify(py('land.needs_prep(["app-3.abc1234567.js"])')));
assert.deepEqual(py('land.needs_prep(["index.html"], ["app-7.abc1234567.js"])'), ['index.html', 'app-7.abc1234567.js'],
  'and so is one that only appears on the delete side: ' + JSON.stringify(py('land.needs_prep(["index.html"], ["app-7.abc1234567.js"])')));

// And the refusal, run for real: the script stops before it commits anything, with the sentence a lane can act on.
// Round 12809 (w16): the probe's three message files were /dev/null, and land.py refuses an empty message file before it
// reads --files - so the bundle refusal this guard exists for never ran, and the guard was red for a reason that had
// nothing to do with bundles. The files carry a round line now, which is what a real landing hands it.
const msg = path.join(work, 'm.txt');
const title = path.join(work, 't.txt');
const body = path.join(work, 'b.txt');
fs.writeFileSync(msg, 'Round 9999 (w4): a probe bundle round\n');
fs.writeFileSync(title, 'Round 9999 (w4): a probe bundle round\n');
fs.writeFileSync(body, 'A probe body.\n');
const run = (extra) => spawnSync('python3', [path.join(root, 'scripts', 'land.py'), '--branch', 'probe-bundle-round', '--base', head,
  '--message-file', msg, '--title-file', title, '--body-file', body,
  '--files', 'index.html', '--repo-dir', FIXTURE].concat(extra), { cwd: FIXTURE, encoding: 'utf8', timeout: 30000, env: ENV });
const refused = run([]);
assert.equal(refused.status, 2, 'a bundle round with no --prep exits 2: ' + refused.stdout + refused.stderr);
assert.match(refused.stdout + refused.stderr, /must pass --prep/, 'and says what is missing: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /--no-prep/, 'and names the escape: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /Nothing was committed/, 'and says nothing was committed: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /index\.html/, 'and names the file that made it a bundle round: ' + refused.stdout);
// The refusal carries the rule, not just the demand: a lane that hits it should read the answer rather than guess.
assert.match(refused.stdout + refused.stderr, /--prep when the round's edit has to be prepared against the fresh tip/,
  'and says when --prep is the right answer: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /--no-prep only when the landing path re-applies the edit from scratch/,
  'and when --no-prep is: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /stored patch applied to whatever bundle it finds is neither/,
  'and names the shape the gate catches: ' + refused.stdout);

// --no-prep is accepted: the run gets past the bundle check and fails later for its own reason, which is the proof
// that the escape works rather than a refusal that fires whatever the lane passes.
const escaped = run(['--no-prep']);
assert.ok(!/must pass --prep/.test(escaped.stdout + escaped.stderr),
  '--no-prep is not refused by the bundle check: ' + escaped.stdout + escaped.stderr);

// The probe ran somewhere disposable, and the only API it could reach was the stub.
assert.notStrictEqual(git('rev-parse', '--show-toplevel'), root, 'the probe must run in a fixture, not in this repo');
assert.strictEqual(rootBranches(), branchesBefore, 'a refusal probe must not leave a branch in this repo');
const calls = fs.existsSync(CALLS) ? JSON.parse(fs.readFileSync(CALLS, 'utf8')) : [];
const pushed = calls.filter((c) => c.method === 'POST' && /\/git\/refs$/.test(c.path) && /refs\/heads\//.test(JSON.stringify(c.body || {})));
assert.deepStrictEqual(pushed, [], 'no probe may create a branch through the API, and every call it made went to the stub');
fs.rmSync(work, { recursive: true, force: true });
console.log('round8494: a bundle round without --prep is refused before anything is committed, --no-prep is the escape, and both probes ran in a fixture whose only API was the stub');
