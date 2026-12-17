// Round 8494 (worker 4), tooling: a bundle round has to say how it re-applies itself, and the tool checks it.
//
// Every bundle round rewrites index.html and renames app-1, so a merge that lands while the lane is preparing touches
// the same two files: the conflict is certain rather than unlucky. Three rounds in one evening died to that window
// while every lane knew about it, which is the case for checking a rule instead of remembering it. A landing that
// touches index.html or app-1*.js without --prep is now refused before anything is committed, and --no-prep is the
// one-word escape for a lane that will re-apply by hand.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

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
const zeros = '0'.repeat(40);
const run = (extra) => spawnSync('python3', ['scripts/land.py', '--branch', 'probe-bundle-round', '--base', zeros,
  '--message-file', '/dev/null', '--title-file', '/dev/null', '--body-file', '/dev/null',
  '--files', 'index.html', '--repo-dir', root].concat(extra), { cwd: root, encoding: 'utf8', timeout: 30000 });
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
console.log('round8494: a bundle round without --prep is refused before anything is committed, and --no-prep is the escape');
