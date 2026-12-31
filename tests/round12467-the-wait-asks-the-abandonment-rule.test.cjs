// Round 12467 (worker 4), from main and w13's reproduction: the abandonment rule is never reached on the path that matters.
// wait_for_lock_free was a pure ls-remote poll, and when its budget ran out the caller stopped before acquire_lock - where
// lock_abandoned lives. A lock whose round is merged, whose branch is gone and which has not beaten for nine minutes was waited
// out and reported as a busy lane: a wait that can only wait.
//
// The guard drives the wait itself with the remote stubbed: the corpse is broken and the wait returns free; a live holder's lock
// is left alone and the wait reports it held.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const scripts = path.join(root, 'scripts');

function run(holder, branchPresent, ageSeconds, pidExpr) {
  const script = [
    'import sys, time, json',
    'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
    'import land',
    'import os, subprocess',
    'DEAD = subprocess.Popen(["sh", "-c", "exit 0"]); DEAD.wait()',
    'PID = ' + pidExpr,
    "land.REPO = 'owner/repo'",
    "land.LOCK_PATH = 'locks/land'",
    'land.lock_ref_present = lambda root: (not land._gone)',
    'land.branch_ref_present = lambda root, b: ' + (branchPresent ? 'True' : 'False'),
    'deleted = []',
    'import datetime',
    'stamp = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=' + String(ageSeconds) + ")).strftime('%Y-%m-%dT%H:%M:%SZ')",
    'def api(method, path, body=None, tok=None, quiet=False):',
    "    if method == 'GET' and '/git/ref/' in path:",
    "        return {'object': {'sha': 'a' * 40}}",
    "    if method == 'GET' and '/commits/' in path:",
    "        return {'committer': {'date': " + JSON.stringify('__STAMP__') + "}, 'message': 'land lock 2026-12-20T11:30:00Z by " + holder + " unit all pid ' + str(PID) + ' run corpse0001'}",
    "    if method == 'DELETE':",
    '        deleted.append(path); land._gone = True; return {}',
    '    return {}',
    'land.api = api',
    "land._gone = False",
    'out = land.wait_for_lock_free(".", 1, 0.01, tok="t")',
    "print(json.dumps({'free': bool(out), 'deleted': deleted}))",
  ].join('\n').replace('"__STAMP__"', 'stamp');
  const res = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  return { status: res.status, text: (res.stdout || '') + (res.stderr || '') };
}

// Round 16876 (w4): the fixture's message is a real lock message now, with a pid. 'held by X at x' is not a lock message,
// so since w13's 16041 the wait reads it as a claim being written and never reaches the abandonment rule this guard exists
// for - the rule was right and the fixture had stopped asking it.
// A corpse: no branch on the remote, older than a beat, and a pid that has exited. The wait must break it and report free.
const corpse = run('w13/11756-gone', false, 600, 'DEAD.pid');
assert.equal(corpse.status, 0, 'the wait ran: ' + corpse.text);
const parsed = JSON.parse(corpse.text.trim().split('\n').pop());
assert.equal(parsed.free, true, 'a corpse is broken and the wait returns free: ' + corpse.text);
assert.equal(parsed.deleted.length, 1, 'and it is deleted once: ' + JSON.stringify(parsed.deleted));

// A live holder: it BEAT five seconds ago. A holder that has not beaten for 600 s is a corpse under LOCK_DEAD_AFTER = 40 s
// whatever its branch says, so this fixture used to assert "a live holder keeps its lock" against a dead one - the rule was
// working and the fixture was wrong. The branch stays present as well: the heartbeat is the liveness signal, not the branch.
const live = run('w9/live-round', true, 5, 'os.getpid()');
assert.equal(live.status, 0, 'the wait ran: ' + live.text);
const held = JSON.parse(live.text.trim().split('\n').pop());
assert.equal(held.free, false, 'a live holder keeps its lock and the wait reports it held: ' + live.text);
assert.equal(held.deleted.length, 0, 'and nothing is deleted: ' + JSON.stringify(held.deleted));

console.log('PASS the wait asks the abandonment rule: a corpse is broken, a live holder is left alone');
