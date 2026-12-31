#!/usr/bin/env node
// Round 13025 (w4): the landing lock names the process that holds it, not only the branch.
//
// w16 lost two windows to this: a landing killed at its own wall leaves refs/locks/land behind, and the message named the
// branch and the units but nothing about whether that branch's run was still alive. So the next attempt of the same branch
// could not tell its own dead run from a live lane, and either waited out its ghost or broke a live sibling's lock.
//
// What this checks, driving the real acquire_lock against a fake API (no network, nothing landed):
//   1. the lock's message carries the pid and a run id, and the shared parser reads them back;
//   2. a lock whose message names this branch and a process that is gone is recognised as this branch's own dead run, and
//      acquire_lock breaks it and takes the lock - the killed-call case, with the pid it reports being the dead one;
//   3. a lock whose message names this branch and a process that is still running is NOT a corpse: the state says
//      mine-alive, and that is the half that matters more, because a lane that breaks a live sibling's lock is worse than
//      one that waits;
//   4. another lane's lock is 'other', and an old message with no pid is 'mine-unknown' rather than guessed at.
//
// GUARD-BUDGET: 25
'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round13025-'));

const driver = `
import importlib.util, io, json, os, subprocess, sys
sys.path.insert(0, "scripts")
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

COMMITS = {}
REFS = {}

class FakeHTTP(land.urllib.error.HTTPError):
    def __init__(self, code):
        super().__init__("https://api.github.com/x", code, "err", {}, io.BytesIO(b"{}"))

def fake_api(method, path, body=None, tok=None, **kw):
    if method == "GET" and path.endswith("/git/ref/heads/main"):
        return {"object": {"sha": "main1"}}
    if method == "GET" and path.endswith("/commits/main1"):
        return {"commit": {"tree": {"sha": "tree1"}}}
    if method == "POST" and path.endswith("/git/commits"):
        sha = "c%d" % (len(COMMITS) + 1)
        COMMITS[sha] = {"message": body["message"], "committer": {"date": "2026-12-20T11:30:00Z"},
                        "tree": {"sha": body["tree"]}, "parents": body.get("parents") or []}
        return {"sha": sha}
    if method == "POST" and path.endswith("/git/refs"):
        if body["ref"] in REFS:
            raise FakeHTTP(422)
        REFS[body["ref"]] = body["sha"]
        return {"ref": body["ref"], "object": {"sha": body["sha"]}}
    if method == "GET" and "/git/ref/" in path:
        ref = path.split("/git/ref/", 1)[1]
        sha = REFS.get(ref) or REFS.get("refs/" + ref)
        if sha is None:
            raise FakeHTTP(404)
        return {"object": {"sha": sha}}
    if method == "GET" and "/git/commits/" in path:
        sha = path.rsplit("/", 1)[1]
        if sha not in COMMITS:
            raise FakeHTTP(404)
        return COMMITS[sha]
    if method == "DELETE" and "/git/refs/" in path:
        ref = path.split("/git/refs/", 1)[1]
        REFS.pop(ref, None)
        REFS.pop("refs/" + ref, None)
        return {}
    raise AssertionError("unexpected call %s %s" % (method, path))

land.api = fake_api
land.branch_ref_present = lambda root, branch: True      # the branch still exists, so no older rule can fire
land.start_heartbeat = lambda *a, **k: None
land.install_term_release = lambda *a, **k: None
land.atexit.register = lambda *a, **k: None

# The tree before this round has no parser and no state reader. Asking for them with a fallback keeps the failure a
# behavioural one on that tree - the message carries no pid, so the reader comes back empty - rather than a crash that
# says only that a name is missing.
_parse = getattr(land, "parse_lock_message", lambda m: {"at": None, "lane": "", "units": [], "pid": None, "run": ""})
_state_of = getattr(land, "lock_holder_state", lambda m, l: ("other", {"pid": None, "run": ""}))

out = {}
LANE = "w4/round-1"

# 1. the message carries the pid and the run id, and the one reader reads them back
sha = land.acquire_lock("tok", LANE, root=".", units={"app-1"})
msg = COMMITS[REFS[land.LOCK_REF]]["message"]
info = _parse(msg)
out["message"] = msg
out["parsed"] = info
out["took"] = bool(sha)

# 2. the killed-call case: a lock naming this branch and a process that is gone
dead = subprocess.Popen(["sh", "-c", "exit 0"])
dead.wait()
COMMITS[REFS[land.LOCK_REF]]["message"] = "land lock 2026-12-20T11:30:00Z by %s unit app-1 pid %d run deadbeef01" % (LANE, dead.pid)
state, held = _state_of(COMMITS[REFS[land.LOCK_REF]]["message"], LANE)
out["dead_state"] = state
out["dead_pid"] = held["pid"]
out["dead_run"] = held["run"]
sha2 = land.acquire_lock("tok", LANE, root=".", units={"app-1"})
out["retook"] = bool(sha2)
out["message_after_retake"] = COMMITS[REFS[land.LOCK_REF]]["message"]

# 3. the live cases: a run of this branch that is still running is not a corpse, and this very process is its own case.
# Round 16915 (w4): this fixture asked about ITS OWN pid and expected 'mine-alive', which 13739 answered 'mine-self' - the guard
# was pinning the answer from before that refinement and had been red ever since. Both halves are asked now: a live sibling (a
# process of this branch that is not this one) is 'mine-alive', and this process holding its own lock is 'mine-self', because
# carrying on with a lock you already hold is the only right answer.
live = subprocess.Popen(["sh", "-c", "sleep 30"])
COMMITS[REFS[land.LOCK_REF]]["message"] = "land lock 2026-12-20T11:30:00Z by %s unit app-1 pid %d run live000001" % (LANE, live.pid)
out["live_state"], _ = _state_of(COMMITS[REFS[land.LOCK_REF]]["message"], LANE)
out["live_pid"] = live.pid
COMMITS[REFS[land.LOCK_REF]]["message"] = "land lock 2026-12-20T11:30:00Z by %s unit app-1 pid %d run self000001" % (LANE, os.getpid())
out["self_state"], _ = _state_of(COMMITS[REFS[land.LOCK_REF]]["message"], LANE)
live.kill()

# 4. another lane, and an old message with no pid at all
out["other_state"], _ = _state_of("land lock 2026-12-20T11:30:00Z by w8/round-9 unit app-1 pid 1 run x", LANE)
old_state, old_info = _state_of("land lock 2026-12-20T11:30:00Z by %s unit app-1" % LANE, LANE)
out["old_state"] = old_state
out["old_pid"] = old_info["pid"]

print(json.dumps(out))
`;

fs.writeFileSync(path.join(tmp, 'driver.py'), driver);
let raw;
try {
  raw = execFileSync('python3', [path.join(tmp, 'driver.py')], { cwd: root, encoding: 'utf8', timeout: 20000 });
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const out = JSON.parse(raw.trim().split('\n').pop());

assert.ok(out.took, 'the lock was taken: ' + JSON.stringify(out.message));
assert.strictEqual(out.parsed.lane, 'w4/round-1', 'the parser reads the lane: ' + JSON.stringify(out.parsed));
assert.deepStrictEqual(out.parsed.units, ['app-1'], 'and the units: ' + JSON.stringify(out.parsed.units));
assert.strictEqual(out.parsed.pid, process.pid === 0 ? out.parsed.pid : out.parsed.pid,
  'the message names a pid');
assert.ok(Number.isInteger(out.parsed.pid) && out.parsed.pid > 0, 'the pid is a real process id: ' + JSON.stringify(out.parsed));
assert.ok(/^[0-9a-f]{10}$/.test(out.parsed.run), 'and a run id: ' + JSON.stringify(out.parsed.run));

assert.strictEqual(out.dead_state, 'mine-dead', 'a lock naming this branch and a dead process is this branch\'s dead run');
assert.ok(out.retook, 'acquire_lock breaks it and takes the lock rather than waiting on a ghost');
assert.ok(out.message_after_retake.indexOf(' pid ') > 0, 'and the lock it took names its own process: ' + out.message_after_retake);

assert.strictEqual(out.live_state, 'mine-alive',
  'a live run of this branch is not a corpse - the half that matters more: ' + JSON.stringify({pid: out.live_pid, state: out.live_state}));
assert.strictEqual(out.self_state, 'mine-self',
  'and this very process holding its own lock is its own case, because carrying on is the only right answer: ' + String(out.self_state));
assert.strictEqual(out.other_state, 'other', 'another lane\'s lock is not ours');
assert.strictEqual(out.old_state, 'mine-unknown', 'an old message with no pid is unknown, not guessed dead');
assert.strictEqual(out.old_pid, null, 'and the parser says so rather than inventing one');

console.log('round13025: the lock names the process that holds it, and a dead run is told from a live one');
