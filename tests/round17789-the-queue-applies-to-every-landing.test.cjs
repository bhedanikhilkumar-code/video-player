// Round 17790 (w4), from w19's nine minutes: the lock queue is real, and it applies to the landing every lane actually runs.
//
// Round 17714 added a ticket queue inside wait_for_lock_free, which the fast-merge path never calls - so an ordinary landing took
// the lock with no ticket at all and won or lost by whichever poll landed first. And the fast path asked for the lock with no
// wait, so a held lock was an immediate refusal that reads like a missed slot. Four things, and this guard measures each: the
// ticket is posted for every contended landing, the lock ref is created only when this call is first in the queue, the ticket
// lives until the lock is actually taken, and the fast path waits its budget. The refusal now says who holds the lock and how
// much of the budget was spent, instead of "take the next window".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const source = fs.readFileSync(LAND, 'utf8');
const count = (needle) => source.split(needle).length - 1;
const at = (needle) => source.indexOf(needle);

// the queue the patch relies on still behaves as it did
const code = 'import json, sys, time, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'now = time.time()\n' +
  'q = [("refs/tickets/0000000001-w19-aaaaaaaa", int(now) - 100, "w19"),\n' +
  '     ("refs/tickets/0000000002-w4-bbbbbbbb", int(now) - 5, "w4")]\n' +
  'print(json.dumps({"queue": [m.ticket_may_proceed([], None, 0, now=now),\n' +
  '                            m.ticket_may_proceed(q, q[0][0], 10, now=now),\n' +
  '                            m.ticket_may_proceed(q, q[1][0], 10, now=now),\n' +
  '                            m.ticket_may_proceed([("r", int(now) - 100, "w19")], "r2", 30, now=now)],\n' +
  '                  "budget": m.LOCK_WAIT_BUDGET, "inline": m.LOCK_INLINE_WAIT}))\n';
const read = JSON.parse(execFileSync('python3', ['-c', code, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 60000 })
  .trim().split('\n').pop());
assert.deepEqual(read.queue, [true, true, false, true],
  'the queue still lets the first ticket through, holds a lane behind a fresh one, and skips a queue stuck past the patience: '
  + JSON.stringify(read.queue));
assert.equal(read.budget, 420, 'and the fast path has a wait budget to spend: ' + read.budget);
assert.equal(read.inline, 45, 'and it spends at most the inline budget of it inside the call, so a waiting landing does not hold '
  + 'a sandbox slot for the whole window: ' + read.inline);

// 1. every contended landing joins the queue, before the gate, whichever merge path runs
assert.equal(count("globals()['_MY_TICKET'] = None"), 1, 'the queue entry is reset once, at the start');
assert.equal(count('if _contends and not args.check_only and not args.gate_only and not args.from_gate:'), 2,
  'the queue is joined on the same condition as the lock itself, in a second place that both merge paths reach');
assert.ok(at("print('land: joined the lock queue as %s' % _queue_ref") < at('sample_ran, sample_tree, sample_tree_obj = set(), None, None'),
  'the queue is joined before the guard phase, not after it');

// 2. the lock ref is created only when this call is first in the queue
assert.equal(count('if _mine_ticket and not ticket_may_proceed(tickets_now(root), _mine_ticket,'), 1,
  'the create is gated on the queue position, once');
assert.ok(at('ticket_may_proceed(tickets_now(root), _mine_ticket,') < at("pushed, why = push_lock_ref(root, lock_commit, tok)"),
  'and that gate sits before the push that creates the ref');

// 3. the ticket lives until the lock is taken, and never past the call
assert.equal(count("_gone_ticket = globals().pop('_MY_TICKET', None)"), 1, 'the take is what drops the ticket');
assert.ok(at("_gone_ticket = globals().pop('_MY_TICKET', None)") > at("globals()['_LOCK_TAKEN_AT'] = time.time()"),
  'and it drops after the lock is stamped as taken, not before');
assert.equal(count("atexit.register(lambda: drop_ticket(root, globals().get('_MY_TICKET') or ''))"), 1,
  'a call that dies before the take still gives its place back');

// 4. the fast path waits, and the refusal says what happened instead of naming a window
assert.equal(count('got = acquire_lock(tok, lane, root=root, units=units, wait=_inline)'), 1,
  'the fast path asks for the lock with a wait, not with none');
assert.equal(count('_inline = LOCK_WAIT_BUDGET if not LOCK_INLINE_WAIT else min(LOCK_WAIT_BUDGET, LOCK_INLINE_WAIT)'), 1,
  'and that wait is the inline cap, so the box is not held for the whole budget');
assert.equal(count('retook=holder_retook, budget=wait if wait is not None else LOCK_WAIT_BUDGET)'), 1,
  'and the refusal is told the budget');
assert.equal(count('take the next window rather than retrying at once'), 0,
  'the sentence that read like a missed slot is gone');
assert.equal(count("if globals().get('_INLINE_WAIT_CAPPED'):"), 1,
  'and the requeue is skipped exactly when that cap is what ran out');
assert.match(source, /gives the box back rather than holding a slot/, 'the line a lane reads says the box is being given back');
assert.match(source, /This landing waited %s '\n?\s*'of its %s budget for it/,
  'and the refusal says how much of the budget this landing spent waiting');

console.log('PASS the lock queue applies to every landing, the fast path waits its budget, and the refusal says what happened');
