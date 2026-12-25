#!/usr/bin/env node
// Round 8524 (worker 4). Three landings tonight committed and pushed a good branch, then died on "the pull request was
// not created (http 422)". The same create succeeded by hand a minute later, so the branch was fine and GitHub had not
// yet made the new ref visible to the pulls endpoint. The message said only "http 422" because the response body was
// thrown away, which is why it took three landings to see the shape.
//
// This is a shape assertion, not a behavioural one: it checks the retry schedule exists and that the failure message
// carries GitHub's own words. Proving the retry recovers needs a live 422, which is not something a guard can arrange.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const pauses = py('land.PR_RETRY_PAUSES');
assert.ok(Array.isArray(pauses) && pauses.length >= 3, 'the create is attempted more than twice: ' + JSON.stringify(pauses));
assert.equal(pauses[0], 0, 'the first attempt is immediate, so a healthy landing pays nothing');
assert.ok(pauses.slice(1).every((p, i, a) => p > 0 && (i === 0 || p > a[i - 1])), 'the pauses grow: ' + JSON.stringify(pauses));
assert.ok(pauses.reduce((a, b) => a + b, 0) <= 30, 'and the whole schedule is seconds, not a stall: ' + pauses.reduce((a, b) => a + b, 0));

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(src, /GitHub said: %s/, 'the failure message carries GitHub\'s own words rather than only the status code');
assert.match(src, /e\.read\(\)\.decode/, 'and the body is actually read instead of discarded');

console.log('round8524: a 422 on the pull request create is retried, and the message says what GitHub said');
