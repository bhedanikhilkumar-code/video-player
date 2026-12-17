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

// The window itself, and that it is ninety seconds rather than the five minutes it was.
assert.equal(py('land.LOCK_MAX_AGE'), 90, 'the stale window is ninety seconds');

// The boundary, both sides: 89 s is still the holder's, 91 s is anyone's. The age is computed inside python so the
// timestamp format never passes through a string interpolation.
const stale = (secs) => py('land.lock_stale((land.datetime.datetime.now(land.datetime.timezone.utc) - '
  + 'land.datetime.timedelta(seconds=' + secs + ')).strftime("%Y-%m-%dT%H:%M:%SZ"))');
assert.equal(stale(89), false, 'a lock held 89 s is still held');
assert.equal(stale(91), true, 'a lock held 91 s is stale and breakable');

// And the lane that is waiting is told how long the wait is, because "wait for it to be released" is useless when the
// holder is dead.
const sentence = py('land.lock_sentence("round9987", 60)');
assert.match(sentence, /held 60 s ago by round9987/, 'the sentence still names the holder and the age');
assert.match(sentence, /goes stale in 30 s/, 'and now says how long until the next lane may break it');
assert.match(py('land.lock_sentence("round9987", 200)'), /goes stale in 0 s/, 'never a negative wait');

console.log('round8518: the landing lock goes stale in ninety seconds, and the wait says how long');
