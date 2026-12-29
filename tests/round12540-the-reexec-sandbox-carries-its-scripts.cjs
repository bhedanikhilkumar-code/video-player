// Round 12539 (w15): the re-exec sandbox carries the scripts land.py needs beside it.
//
// When a worktree's scripts/land.py differs from origin/main's, land re-execs into a copy it writes into /tmp. That copy used
// to be land.py alone, and land.py execs a sibling tool by the path next to itself - so every lane whose land.py differed
// could not land at all: "can't open file '/tmp/land-tooling-XXXX/check-manifest-declared.py'", which reads as a broken box
// rather than a broken copy. That is exactly the case a round which edits land.py creates.
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const code = [
  'import sys, os, json',
  'sys.path.insert(0, ' + JSON.stringify(path.join(root, 'scripts')) + ')',
  'import land',
  'theirs = land.tooling_source(' + JSON.stringify(root) + ')',
  'assert theirs, "origin/main scripts/land.py could not be read"',
  'd = land.reexec_sandbox(' + JSON.stringify(root) + ', theirs)',
  'print(json.dumps({"dir": d, "files": sorted(os.listdir(d)), "land_matches": open(os.path.join(d, "land.py")).read() == theirs}))'
].join('\n');
const r = JSON.parse(execFileSync('python3', ['-c', code], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

assert.ok(r.land_matches, 'the sandbox land.py is not origin/main\'s land.py');
assert.ok(r.files.includes('check-manifest-declared.py'),
  'the sandbox does not carry check-manifest-declared.py, which land.py execs beside itself - the re-exec would die on a /tmp path: ' + JSON.stringify(r.files.slice(0, 8)));
assert.ok(r.files.includes('prepush-check.sh'), 'the sandbox does not carry prepush-check.sh, which the gate runs');

console.log('PASS round12540: the re-exec sandbox carries ' + r.files.length + ' scripts including check-manifest-declared.py and prepush-check.sh, with land.py from origin/main');
