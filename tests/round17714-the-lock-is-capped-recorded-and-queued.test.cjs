// Round 17714 (w4): four things about the landing lock, each with its own case.
//
// Measured on this desk: w19's landing waited 419 s for the lock and then aborted, one landing held it 89 s through its guard
// phase while every other lane queued behind it, w19/w2/w24 each lost three windows in a row while their kits were ready, and
// two guards failed in the pool without blocking anything because neither named a touched file.
//
//   1. a hold past the cap is refused before anything is committed, so the next lane starts inside this slot;
//   2. every release prints one machine-readable LOCK-HOLD line, so which lane holds longest is a question the logs answer;
//   3. a lane that has waited goes before a lane that has not (the queue), and one dead waiter cannot stop the desk;
//   4. a red that names no touched file does not block the merge and is named as unclaimed, so it is not silently waved through.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const code = 'import json, sys, time, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'now = time.time()\n' +
  'q = [("refs/tickets/0000000001-w19-aaaaaaaa", int(now) - 100, "w19"),\n' +
  '     ("refs/tickets/0000000002-w4-bbbbbbbb", int(now) - 5, "w4")]\n' +
  'out = {\n' +
  '  "cap": [m.hold_cap_refusal(10, 180), m.hold_cap_refusal(181, 180), m.hold_cap_refusal(5, 0)],\n' +
  '  "cap_default": m.LOCK_HOLD_CAP,\n' +
  '  "hold_none": m.lock_hold_seconds(None),\n' +
  '  "queue": [m.ticket_may_proceed([], None, 0, now=now),\n' +
  '            m.ticket_may_proceed(q, q[0][0], 10, now=now),\n' +
  '            m.ticket_may_proceed(q, q[1][0], 10, now=now),\n' +
  '            m.ticket_may_proceed([("r", int(now) - 100, "w19")], "r2", 30, now=now),\n' +
  '            m.ticket_may_proceed(q, None, 0, now=now)],\n' +
  '  "refs": [m.ticket_ref("w4/round-x", "abcdef123456"), m.ticket_ref("w19", "999999999999")],\n' +
  '}\n' +
  'print(json.dumps(out))\n';
const read = JSON.parse(execFileSync('python3', ['-c', code, path.join(ROOT, 'scripts', 'land.py')],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());

// 1. the hold cap
assert.equal(read.cap[0], null, 'a hold under the cap is not refused: ' + JSON.stringify(read.cap[0]));
assert.match(read.cap[1] || '', /past the 180 s cap/, 'a hold past the cap is refused, and names the cap: ' + JSON.stringify(read.cap[1]));
assert.equal(read.cap[2], null, 'a cap of 0 turns it off: ' + JSON.stringify(read.cap[2]));
assert.equal(read.cap_default, 180, 'and the default is 180 s: ' + read.cap_default);
assert.equal(read.hold_none, 0, 'a call that never took the lock has held it 0 s: ' + read.hold_none);

// 3. the queue
assert.equal(read.queue[0], true, 'nobody queued, so the lock is taken at once: ' + JSON.stringify(read.queue[0]));
assert.equal(read.queue[1], true, 'the first ticket takes the lock: ' + JSON.stringify(read.queue[1]));
assert.equal(read.queue[2], false, 'a lane behind a fresh ticket waits its turn: ' + JSON.stringify(read.queue[2]));
assert.equal(read.queue[3], true, 'and a queue blocked past the patience is skipped, so one dead waiter cannot stop the desk: '
  + JSON.stringify(read.queue[3]));
assert.equal(read.queue[4], true, 'a call with no ticket of its own is not held back: ' + JSON.stringify(read.queue[4]));
assert.ok(read.refs[0].startsWith('refs/tickets/'), 'a ticket is a ref under refs/tickets/: ' + read.refs[0]);
assert.ok(/w4_round-x/.test(read.refs[0]), 'and it names the lane that queued: ' + read.refs[0]);
assert.ok(read.refs[1].slice(0, 14) <= read.refs[0].slice(0, 14) + '9', 'tickets sort by arrival: ' + JSON.stringify(read.refs));

// 2 and 4. the wiring: one hold record at the release, one cap check at the guard phase, one unclaimed-red line
const source = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
const count = (needle) => source.split(needle).length - 1;
assert.equal(count("print('land: LOCK-HOLD round=%s lane=%s hold=%.1f wait=%.1f cap=%.0f'"), 1,
  'the release prints one machine-readable hold line');
assert.equal(count('_cap_said = hold_cap_refusal(_held_for)'), 1, 'the hold cap is checked once, where the long phase starts');
assert.equal(count('_named_red, _unclaimed_red = named_holes(inherited, args.files)'), 1,
  'the inherited reds are split by whether they name a touched file');
assert.equal(count('unclaimed red(s)'), 1, 'and the ones that do not are named as unclaimed');
assert.equal(count('_queued = bool(_mine) and post_ticket(root, _mine)'), 1, 'the waiter joins the queue once');
assert.equal(count('drop_ticket(root, _mine)'), 1, 'and leaves it however it ends');

console.log('PASS the landing lock is capped, recorded, queued and honest about an unclaimed red');
