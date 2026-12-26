#!/usr/bin/env node
// Round 8528 (worker 4). Two things that stopped the sweep finishing.
//
// First, a sweep that is killed leaves nothing: the JSON is printed at the end, so a call that runs out of time produces
// no evidence at all, and I spent three calls proving that about guards 1000-1400. --log appends one line per finished
// guard as it completes, so the next call resumes with --after N where N is the number of lines already there.
//
// Second, a guard still running when the sweep's own clock runs out is slow, not red. It never reported a verdict, and
// putting it in the red list next to a guard whose assertion failed makes the list useless: a lane cannot tell which
// lines are its own rot and which are a browser test that needs a slot.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');

const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-log-'));
fs.mkdirSync(path.join(tree, 'tests'));
fs.writeFileSync(path.join(tree, 'tests', 'a-fine.test.cjs'), 'console.log("fine");\n');
fs.writeFileSync(path.join(tree, 'tests', 'b-red.test.cjs'), 'console.error("no");\nprocess.exit(4);\n');
fs.writeFileSync(path.join(tree, 'tests', 'c-slow.test.cjs'),
  'const end = Date.now() + 3000; while (Date.now() < end) {}\nconsole.log("slow");\n');

const log = path.join(tree, 'sweep.log');
const run = spawnSync('python3', [sweep, '--root', tree, '--jobs', '1', '--timeout', '1', '--log', log, '--json'],
  { encoding: 'utf8' });

const lines = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
assert.equal(lines.length, 3, 'every guard that finished is in the log: ' + lines.length);
assert.deepEqual(lines.map((r) => r.guard.split('/').pop()).sort(),
  ['a-fine.test.cjs', 'b-red.test.cjs', 'c-slow.test.cjs'], 'and the log names them');

const result = JSON.parse(run.stdout);
assert.equal(result.red.length, 1, 'only the guard that actually failed is red: ' + JSON.stringify(result.red.map((r) => r.guard)));
assert.equal(result.red[0].guard.split('/').pop(), 'b-red.test.cjs', 'and it is the right one');
assert.equal(result.timed_out.length, 1, 'the slow guard is a timeout, not a red: ' + JSON.stringify(result.timed_out.map((r) => r.guard)));
assert.equal(result.ok, 1, 'and the fine guard is the only one counted as fine');
assert.equal(run.status, 1, 'a red guard still makes the sweep exit non-zero');

const resume = spawnSync('python3', [sweep, '--root', tree, '--after', '3', '--json'], { encoding: 'utf8' });
assert.match(resume.stdout, /no guard matches/, 'past the end of the list there is nothing to run');

fs.rmSync(tree, { recursive: true, force: true });
console.log('round8528: the sweep logs each guard as it finishes, and a timeout is slow rather than red');
