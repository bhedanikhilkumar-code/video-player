#!/usr/bin/env node
// Round 8518 (worker 4). The landing lock went stale after five minutes, and every stale hold measured in one evening
// was a killed caller - 56 s, 110 s, 216 s, 254 s - so a dead lane parked the whole queue for five minutes. Ninety
// seconds is three times the honest holding time of a landing, so a slow landing is never broken under itself and a
// dead one costs a minute and a half.
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// The window itself, and that it is forty seconds rather than the five minutes it was. Round 8590 gave the lock a
// heartbeat, so a holder that is alive says so every few seconds and a dead one is detectable in under a minute: the
// window came down from ninety to forty and this pin followed it. What the guard is for is unchanged - a lock held
// just under the window is still held, and one held past it is stale and breakable.
assert.equal(py('land.LOCK_MAX_AGE'), 40, 'the stale window is forty seconds, which the heartbeat allows');

// The boundary, both sides: 89 s is still the holder's, 91 s is anyone's. The age is computed inside python so the
// timestamp format never passes through a string interpolation.
const stale = (secs) => py('land.lock_stale((land.datetime.datetime.now(land.datetime.timezone.utc) - '
  + 'land.datetime.timedelta(seconds=' + secs + ')).strftime("%Y-%m-%dT%H:%M:%SZ"))');
assert.equal(stale(39), false, 'a lock held 39 s is still held');
assert.equal(stale(41), true, 'a lock held 41 s is stale and breakable');

// And the lane that is waiting is told how long the wait is, because "wait for it to be released" is useless when the
// holder is dead.
// The countdown is the window minus the age, so the call is made at an age that leaves room in the forty-second window
// rather than at 60 s, which is now past it.
const sentence = py('land.lock_sentence("round9987", 10)');
assert.match(sentence, /held 10 s ago by round9987/, 'the sentence still names the holder and the age');
assert.match(sentence, /goes stale in 30 s/, 'and says how long until the next lane may break it: the window less the age');
assert.match(py('land.lock_sentence("round9987", 200)'), /goes stale in 0 s/, 'never a negative wait');

console.log('round8518: the landing lock goes stale in ninety seconds, and the wait says how long');
