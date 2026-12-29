// GUARD-BUDGET: 60 s
// Round 16037 (w13), from w17's log: the heartbeat called beat_lock_message(root, ...) inside a function with no root, so every beat raised
// NameError, the stamp stopped moving, and - with 16034's fast-path ask - another lane could break a LIVE landing's lock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def heartbeat_once(tok, lane, tree, previous=None, root=None):'),
  'the beat must be given the tree it looks its rule up in');
assert.ok(src.includes("_root = root or os.environ.get('VP_REPO_DIR') or os.getcwd()"),
  'and fall back to the worktree this process runs in');
assert.ok(src.includes('beat_lock_message(_root, stamp, lane)'),
  'so the message builder is never called with a name that does not exist');
assert.ok(src.includes('def start_heartbeat(tok, lane, tree, root=None):') && src.includes('heartbeat_once(tok, lane, tree, root=root)'),
  'the thread that beats passes it through');
assert.ok(src.includes('so it is retried at once'), 'a beat that fails is retried immediately, not a whole beat later');
assert.ok(src.includes('def lock_abandoned(age, holder, holder_branch_present, beat=LOCK_BEAT, round_merged=False, holder_pid=None):'),
  'the abandonment rule must be able to see the holder pid');
assert.ok(src.includes('if holder_pid is not None and lock_pid_alive(holder_pid):'),
  'and a pid that is alive on this box is a live landing, whatever its stamp says');

const probe = `
import os, sys
sys.path.insert(0, 'scripts')
import land
assert land.lock_abandoned(300, 'w13/round-16037', False, holder_pid=1) is False, \\
    'a lock whose holder pid is alive here is never abandoned, however old its stamp'
assert land.lock_abandoned(300, 'w13/round-16037', False, holder_pid=999999) is True, \\
    'a pid that is gone is decided by the beat, as before'
assert land.lock_abandoned(3, 'w13/round-16037', False) is False, 'a young hold with no pid is not abandoned'
assert land.lock_abandoned(300, 'w13/round-16037', False) is True, 'an old hold with no pid still goes stale'
msg = land.beat_lock_message('.', '2026-12-29T00:00:00Z', 'w13/round-16037')
assert ' pid ' in msg and ' run ' in msg, 'the beat still carries the holder identity: ' + msg
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the beat finds its tree and a live pid is never broken');
