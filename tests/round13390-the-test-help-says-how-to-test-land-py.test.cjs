#!/usr/bin/env node
// Round 13390 (downloader lane). land.py re-execs into origin/main's copy when the worktree's copy differs, so a guard that runs the
// landing through the CLI tests main's land.py and not the tree's. Round 13328's guard found that the hard way. This pins the
// sentence that puts the answer where the next person writing such a guard is already reading: --test's own help.
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const help = execFileSync('python3', ['scripts/land.py', '--help'], {
  cwd: root, encoding: 'utf8', env: { ...process.env, VP_LAND_REEXEC: '1' },
});
assert.match(help, /VP_LAND_REEXEC=1/, 'the --test help names the variable that tests the tree\'s copy: ' + help.slice(0, 200));
assert.match(help, /re-execs into that copy/, 'and says why it is needed, not only that it exists');
const at = help.lastIndexOf('--test');
assert.ok(at > 0, 'the options list has a --test entry');
const near = help.slice(at, at + 900);
assert.match(near, /VP_LAND_REEXEC=1/, 'the sentence is in --test\'s help, not somewhere else in the output: ' + near.slice(0, 200));

console.log('round13390: the landing help says a guard that runs the landing must set VP_LAND_REEXEC=1 to test the tree copy');
