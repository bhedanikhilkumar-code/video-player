#!/usr/bin/env node
// Round 8553 (worker 4, from main). Round 8552 had to land with --no-guards: 1,699 guards name tests/page-source.cjs and the
// gate's guard stage cannot finish inside a lane's 118 s wall. The honest reason for that went into a message to main instead of
// into the log, and the log is where the next reader looks. An escape hatch that leaves no trace in the record is how a good
// check gets switched off quietly.
//
// So a landing that skips the guard stage says so, in its own line, naming what did not run and what still did.
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const said = py('land.no_guards_sentence()');
assert.match(said, /^land: NO GUARDS - --no-guards was passed/, 'the line says which flag and that it was used: ' + said);
assert.match(said, /none of the guards that name a touched file ran/, 'and exactly what did not run');
assert.match(said, /The gate ran its other checks/, 'and what still did');
assert.match(said, /the round's own test still runs/, 'including the round test, so a reader knows what the landing proved');

// The wiring: the print is on the --no-guards path, not somewhere else. A shape assertion, said so.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(source, /if args\.no_guards:\s*\n\s*print\(no_guards_sentence\(\)\)/, 'the landing prints it when the flag is used');
// Round 8556 added a report to that call so the sample can be printed; the branch is still the else of the same if.
assert.match(source, /else:\s*\n\s*sample = \{\}\s*\n\s*ran, skipped, failed = guards_naming\(/,
  'and the guard stage is the else of that branch');

// And the landing still runs (rule 30: a guard that only calls the function cannot see a program that stopped).
const smoke = spawnSync('python3', ['scripts/land.py', '--branch', 'x'], { cwd: root, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, VP_LAND_REEXEC: '1' } });
assert.equal(smoke.status, 2, 'the landing still refuses an incomplete call: ' + (smoke.stdout || '') + (smoke.stderr || ''));
assert.match(smoke.stdout, /--base is required/, 'and says what it is missing');

console.log('round8553: a landing that skips the guard stage prints why, in the log, naming what did not run');
