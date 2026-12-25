#!/usr/bin/env node
// Round 8550 (worker 4, from worker 9 through main). A landing that stops on its own failing test used to say "the round's
// own test failed (exit 1)" and then print the test's last twelve lines. For a crash those lines are the tail of a stack and
// "Node.js v22.24.0", so the one thing a lane needs - which test failed - was above the part it could see and missing from the
// part it read. Worker 9 read a failing translation-row test as the gate crashing on the patch path, and lost part of a fire
// to it.
//
// The name is in the sentence now, and the sentence is printed immediately before the output it belongs to.
//
// Proven end to end by hand before landing, because the gate will not run against a base that is not origin/main and the
// change under test is land.py itself: a throwaway clone whose origin/main is the scratch commit, a test that exits 1, and
// the landing aborted with
//   ABORT: the round's own test failed: tests/round8550-zz-deliberate-failure.test.cjs (exit 1), so nothing was committed.
// followed by that test's own line. This guard cannot afford that run (the gate is about 17 s), so it holds the sentence and
// the wiring, and the end-to-end output above is the evidence that the wiring is reached.
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const said = py('land.test_failed_sentence("tests/round8539-translation-rows.test.cjs", 1)');
assert.match(said, /^the round's own test failed: tests\/round8539-translation-rows\.test\.cjs \(exit 1\)/,
  'the sentence names the test and its exit code first: ' + said);
assert.match(said, /nothing was committed/, 'and says the landing stopped');
assert.match(said, /Its last lines:$/, 'and that the output follows it');

const reapplied = py('land.test_failed_sentence("tests/x.test.cjs", 3, where="on the re-applied tree")');
assert.match(reapplied, /on the re-applied tree: tests\/x\.test\.cjs \(exit 3\)/,
  'the re-applied-tree case names its test too: ' + reapplied);

// The wiring, a shape assertion and said so: both places that stop on a failing test use the sentence.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const uses = [...source.matchAll(/test_failed_sentence\(/g)].length;
assert.ok(uses >= 3, 'the sentence is defined and used at both failing-test sites: ' + uses + ' mentions');
assert.ok(!/the round's own test failed \(exit/.test(source), 'and no site still prints an unnamed failure');

// And the landing still runs at all: a guard that only called the function would not see a program that stopped (rule 30).
const smoke = spawnSync('python3', ['scripts/land.py', '--branch', 'x'], { cwd: root, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, VP_LAND_REEXEC: '1' } });
assert.equal(smoke.status, 2, 'the landing still refuses an incomplete call: ' + (smoke.stdout || '') + (smoke.stderr || ''));
assert.match(smoke.stdout, /--base is required/, 'and says what it is missing');

console.log('round8550: a landing that stops on its own failing test names the test in the sentence, before its output');
