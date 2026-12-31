// Round 8504 (worker 4), tooling: a lane that dies holding the lock is recovered by the next one, and the time it costs
// is the stale window plus a few seconds.
//
// The lock's stale break had fired once in anger (worker 13's ref, 325 s) but nobody had watched a dead holder be
// recovered on purpose. The ref name and the stale window are overridable for exactly this: the exercise runs against
// refs/locks/test-land with a fifteen-second window, so the real lock is never touched.
//
// Measured in the exercise that produced this round: a holder that took the lock and never released it; the next lane
// arrived 3 s later and was correctly refused at 6 s old; at 28 s old, past the 15 s window, it broke the stale lock,
// took it and released it in 3.9 s. With the production window that is five minutes plus about four seconds.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (env) => execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; ' +
  'print(json.dumps([land.LOCK_REF, land.LOCK_PATH, land.LOCK_MAX_AGE, land.lock_sentence("worker 3", 42)]))'],
  { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, env) }).trim().split('\n').pop();

// The production defaults: the real ref and a ninety-second window (round 8518 shortened it from five minutes, because
// every stale hold measured in one evening was a killed caller and never a landing still working).
const prod = JSON.parse(read({}));
assert.equal(prod[0], 'refs/locks/land', 'the production lock is the real ref: ' + prod[0]);
assert.equal(prod[1], 'locks/land', 'and its URL form drops the refs/ prefix: ' + prod[1]);
// Round 13621: the heartbeat brought the window from ninety seconds to forty (round 8590); the exercise below is what this
// guard is for and it still runs against its own window through VP_LOCK_MAX_AGE.
assert.equal(prod[2], 40, 'with a forty-second stale window: ' + prod[2]);
assert.match(prod[3], /refs\/locks\/land/, 'and the waiting sentence names that ref: ' + prod[3]);

// The overrides, which are what make the recovery exercisable without blocking the real lock.
const test = JSON.parse(read({ VP_LOCK_REF: 'refs/locks/test-land', VP_LOCK_MAX_AGE: '15' }));
assert.equal(test[0], 'refs/locks/test-land', 'the ref name can be overridden: ' + test[0]);
assert.equal(test[1], 'locks/test-land', 'and the URL form follows it: ' + test[1]);
assert.equal(test[2], 15, 'and so can the stale window: ' + test[2]);
assert.match(test[3], /refs\/locks\/test-land/, 'and the sentence follows the override rather than a hard-coded name: ' + test[3]);
console.log('round8504: the lock ref and stale window are overridable, and the sentence names the ref in use');
