#!/usr/bin/env node
// Round 8547 (worker 4, from worker 12 through main). land.py said "unchanged from the base - it commits as no change" for a
// file whose content already matches the base, and worker 12 has read that twice as "my patch did nothing". It usually means
// the opposite: an earlier attempt of the same round merged before the call died, so the file is already in main and there is
// nothing left to commit. The tool knew that and did not say it.
//
// The sentence is a function now, so the guard calls it rather than grepping the source for it: the words a lane reads are
// the thing under test.
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const said = py('land.unchanged_sentence("app-1.deadbeef00.js", "0123456789abcdef")');
assert.match(said, /^land: app-1\.deadbeef00\.js already matches the base you gave \(01234567\)/,
  'it names the file and the base it was compared with: ' + said);
assert.match(said, /commits as no change/, 'it still says what will happen: nothing is committed for that file');
assert.match(said, /That is not your patch failing/, 'and it takes the wrong reading away');
assert.match(said, /already in/, 'it names the likely reason: an earlier attempt of the round landed');
assert.match(said, /git merge-base --is-ancestor <your sha> origin\/main/,
  'it gives the check that settles it, rather than advice to look around');
assert.match(said, /land only the files that still differ/, 'and what to do if the round is already in');

// The landing still runs at all. This is not decoration: my first version of this round put the new function at column
// zero in the middle of main(), which ended main there and left the rest of its body as unreachable code inside the new
// function - land.py then exited 0 having done nothing, silently, and the guard above passed because it only called the
// function. A sentence test cannot see that. This can: the landing refuses an incomplete call the way it always has.
const smoke = spawnSync('python3', ['scripts/land.py', '--branch', 'x'], { cwd: root, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, VP_LAND_REEXEC: '1' } });
assert.equal(smoke.status, 2, 'the landing still refuses an incomplete call: ' + (smoke.stdout || '') + (smoke.stderr || ''));
assert.match(smoke.stdout, /--base is required/, 'and says what it is missing, rather than exiting silently');

// The wiring, which is a shape assertion and is the weakest part of this guard: the print uses the sentence.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(source, /print\(unchanged_sentence\(path, args\.base\)\)/, 'the landing prints that sentence');
assert.ok(!/unchanged from the base - it commits as no change/.test(source), 'and the old wording is gone');
console.log('round8547: a file that already matches its base says the round may already be in, and how to check before re-running');
