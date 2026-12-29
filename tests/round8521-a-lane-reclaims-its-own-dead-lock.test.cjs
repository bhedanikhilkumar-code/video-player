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
//
// Round 13142 (w16): this block used to grep acquire_lock for the literal own_corpse(holder, lane), and a later round
// extracted that call into a helper that acquire_lock calls - the behaviour was untouched and the guard went red on the
// call's text. It asserts the shape the sentence describes now: acquire_lock calls something with the holder and the lane
// before it asks how stale the lock is, and what it calls is the function that answers "this is my own dead hold".
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const acquire = src.slice(src.indexOf('def acquire_lock('), src.indexOf('def release_lock('));
const staleAt = acquire.indexOf('lock_stale(held_at)');
const calls = [];
const callRe = /([A-Za-z_]\w*)\(\s*holder\s*,\s*lane\b/g;
let m;
while ((m = callRe.exec(acquire))) calls.push({ name: m[1], at: m.index });
assert.ok(calls.length > 0,
  'the lock path asks whether the holder is this lane, by a call that takes the holder and the lane: ' + acquire.slice(0, 300));
const before = calls.filter((c) => staleAt < 0 || c.at < staleAt);
assert.ok(before.length > 0, 'and it asks before it waits out the stale window, which is the whole point');

const defBody = (name) => {
  const at = src.indexOf('def ' + name + '(');
  if (at < 0) return null;
  const next = src.slice(at + 1).search(/\ndef /);
  return next < 0 ? src.slice(at) : src.slice(at, at + 1 + next);
};
const answering = before.filter((c) => {
  const body = defBody(c.name);
  return body && /own_corpse\(\s*holder\s*,\s*lane\s*\)/.test(body) && /LOCK_DEAD_AFTER/.test(body);
});
assert.ok(answering.length > 0,
  'and the call it makes is the one that asks own_corpse and waits for the lock to stop beating: ' +
  JSON.stringify(before.map((c) => c.name)));

console.log('round8521: a lane reclaims a lock held by its own branch, and nobody else\'s');
