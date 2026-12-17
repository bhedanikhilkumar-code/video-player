#!/usr/bin/env node
// Round 8521 (worker 4, from worker 11's report). A landing killed mid-flight leaves the landing lock held under that
// lane's branch name, and the lane's next run cannot tell that corpse from another lane working: it waits out the
// ninety-second window, and the run that lost the lock often ends with its PR closed and unmerged, which reads exactly
// like a refused landing. A lane knows its own branch, so a lock under that name is its own corpse and it can be
// reclaimed at once.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// The accepting case: the lock is under this landing's own branch name.
assert.equal(py('land.own_corpse("w4-8521-own-corpse", "w4-8521-own-corpse")'), true,
  'a lock under this lane\'s own branch is its own corpse');
assert.equal(py('land.own_corpse(" w4-8521-own-corpse ", "w4-8521-own-corpse")'), true,
  'and trailing space in the recorded name does not hide it');

// The cases that must NOT reclaim: another lane's live lock, and a lock that did not name its holder. Breaking either
// would be the bug the lock exists to prevent.
assert.equal(py('land.own_corpse("round9987-empty-scope", "w4-8521-own-corpse")'), false,
  'another lane\'s lock is not ours to break, however old it is');
assert.equal(py('land.own_corpse("", "w4-8521-own-corpse")'), false,
  'a lock that did not name its holder is not assumed to be ours');
assert.equal(py('land.own_corpse("w4-8521-own-corpse", "")'), false, 'and a landing with no branch claims nothing');

// And the wiring: the reclaim runs before the stale check, so a fresh corpse is taken at once rather than waited out.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const acquire = src.slice(src.indexOf('def acquire_lock('), src.indexOf('def release_lock('));
const reclaimAt = acquire.indexOf('own_corpse(holder, lane)');
const staleAt = acquire.indexOf('lock_stale(held_at)');
assert.ok(reclaimAt > 0, 'the lock path asks whether the holder is this lane');
assert.ok(reclaimAt < staleAt, 'and asks before it waits out the stale window, which is the whole point');

console.log('round8521: a lane reclaims a lock held by its own branch, and nobody else\'s');
