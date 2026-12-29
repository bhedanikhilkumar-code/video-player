// GUARD-BUDGET: 30 s
// Round 153xx (w13), from main and w10's two lock bugs: a beat that fails must not kill the heartbeat thread.
//
// The lock's liveness is the heartbeat, and a lock that has not beaten for two beats is broken by the next waiter. The beat runs in
// a thread whose loop called heartbeat_once bare - so any exception (5xx, timeout, a 422 from a racing delete) ended the thread and
// a LIVE holder's lock looked dead 40 s later. w10 saw a lock broken at 41 s with its holder in the gate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const at = src.indexOf('def start_heartbeat(');
assert.ok(at > 0, 'the heartbeat must exist in scripts/land.py');
const body = src.slice(at, at + 1400);
assert.match(body, /try:\n\s+_beat = heartbeat_once\(tok, lane, tree\)\n\s+except Exception as _why:/,
  'the beat must be wrapped: an exception in the thread ends the heartbeat, and a live lock then looks dead to the next waiter');
assert.match(body, /if _beat == 'gone':\n\s+break/,
  'and only a beat that comes back gone stops it - that is the one answer that says the ref is not this process\'s');

console.log('ok - a failed beat is logged and the heartbeat goes on');
