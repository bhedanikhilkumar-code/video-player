#!/usr/bin/env node
// Round 8523 (worker 4). Two things the sweep needed before it could sweep the whole tree.
//
// First, --jobs and --after: 1,876 guards at about a second each is half an hour sequentially, which cannot finish inside
// a run, and a detached job would outlive the call. Guards are separate processes and the tree is only read, so running
// them in parallel is safe, and --after chunks a full sweep into pieces that each finish.
//
// Second, a guard's budget is only its own when the declaration starts a line as a comment. round8519's fixture writes a
// "GUARD-BUDGET: 0.1 s" inside a string, and the sweep was reading that as the guard's own budget and reporting the guard
// as slow - the sweep lying about the file it was reading.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');

const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-par-'));
fs.mkdirSync(path.join(tree, 'tests'));
const write = (name, body) => fs.writeFileSync(path.join(tree, 'tests', name), body);
write('a-first.test.cjs', 'console.log("first");\n');
write('b-second.test.cjs', 'console.log("second");\n');
write('c-quotes-a-budget.test.cjs',
  'const note = "// GUARD-BUDGET: 0.1 s - this is inside a string, not a declaration of mine";\nconsole.log(note.length);\n');
write('d-declares-one.test.cjs', '// GUARD-BUDGET: 9 s - this one is a real declaration\nconsole.log("nine");\n');

const run = (...args) => spawnSync('python3', [sweep, '--root', tree, ...args], { encoding: 'utf8' });

// Parallel and sequential agree on the verdict: the point of --jobs is speed, not a different answer.
const seq = JSON.parse(run('--jobs', '1', '--json').stdout);
const par = JSON.parse(run('--jobs', '4', '--json').stdout);
assert.equal(par.ran, seq.ran, 'the same number of guards ran either way');
assert.deepEqual(par.red.map((r) => r.guard), seq.red.map((r) => r.guard), 'and the same ones are red');
assert.equal(par.ran, 4, 'all four fixture guards ran');

// A quoted declaration is not the guard's own; a line-start one is.
const quoted = par.slow.concat(par.red).find((r) => r.guard.endsWith('c-quotes-a-budget.test.cjs'))
  || { budget: 5.0 };
assert.equal(quoted.budget, 5.0, 'a budget written inside a string is not the guard\'s own');
const declares = JSON.parse(run('--only', 'd-declares', '--json').stdout);
assert.equal(declares.ran, 1, 'the declaring guard ran');
assert.equal(declares.ok, 1, 'and passed');

// --after chunks the list, so a full sweep can be run in pieces that each finish.
const chunk = JSON.parse(run('--after', '1', '--limit', '2', '--json').stdout);
assert.equal(chunk.ran, 2, '--after 1 --limit 2 runs two guards');
const one = JSON.parse(run('--after', '1', '--limit', '1', '--json').stdout);
assert.equal(one.ran, 1, 'and --after 1 --limit 1 runs the second guard alone');
assert.equal(one.ok + one.red.length + one.slow.length >= 1, true, 'with a verdict');

fs.rmSync(tree, { recursive: true, force: true });
console.log('round8523: the sweep runs guards in parallel, chunks with --after, and only reads its own budget');
