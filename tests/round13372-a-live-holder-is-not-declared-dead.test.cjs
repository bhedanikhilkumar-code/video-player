// Round 13362 (w12): the landing lock's abandonment rule called a live holder dead. A landing releases its claim right after
// its merge and then keeps working for up to 150 s - branch delete, pages watch - still holding the lock, so for that whole
// window every waiting lane computed round_merged=True and broke the ref "whatever the beat says". w13 held 21:27:32 to
// 21:29:28 tonight and w17's merge at 21:29:26 was inside it. The second half: the release deleted whatever was at the ref,
// so the lane whose lock had been broken deleted the next holder's lock on its way out.
//
// The beat decides liveness. A merged round may shorten the wait to one beat and not below it, and a release whose ref names
// another run leaves it alone.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'lockrule-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

// 1. the abandonment rule: a merged round with a live beat is NOT dead; with a stopped beat it is
const rules = drive(`
print(json.dumps({
  "merged_fresh": m.lock_abandoned(3, "w13/round-13357", False, round_merged=True),
  "merged_one_beat": m.lock_abandoned(int(m.LOCK_BEAT) + 1, "w13/round-13357", False, round_merged=True),
  "merged_dead": m.lock_abandoned(int(m.LOCK_DEAD_AFTER) + 1, "w13/round-13357", False, round_merged=True),
  "unmerged_fresh": m.lock_abandoned(3, "w17/round-13369", False, round_merged=False),
  "unmerged_dead": m.lock_abandoned(int(m.LOCK_DEAD_AFTER) + 1, "w17/round-13369", False, round_merged=False),
}))
`);
assert.equal(rules.merged_fresh, false, 'a merged round whose holder is still beating is NOT dead (' + JSON.stringify(rules) + ')');
assert.equal(rules.merged_one_beat, true, 'a merged round whose beat has stopped for a beat is dead (' + JSON.stringify(rules) + ')');
assert.equal(rules.merged_dead, true, 'and one that has stopped for two beats is dead (' + JSON.stringify(rules) + ')');
assert.equal(rules.unmerged_fresh, false, 'a fresh unmerged holder is alive (' + JSON.stringify(rules) + ')');
assert.equal(rules.unmerged_dead, true, 'a stale unmerged holder is dead (' + JSON.stringify(rules) + ')');

// 2. the release leaves another run's lock alone, and deletes this run's own
const rel = drive(`
calls = []
state = {"message": "land lock 2026-12-22T21:29:00Z by w12/round-9 unit all pid 1 run other-run"}
def api(method, path, body=None, tok=None, quiet=False):
    calls.append({"method": method, "path": path})
    if method == 'GET' and '/git/ref/' in path:
        return {"object": {"sha": "e" * 40}}
    if method == 'GET' and '/git/commits/' in path:
        return {"message": state["message"], "committer": {"date": "2026-12-22T21:29:00Z"}}
    if method == 'DELETE':
        return {}
    return {}
m.api = api
m.stop_heartbeat = lambda: None
m.RUN_ID = "this-run"
out = m.release_lock("tok")
print(json.dumps({"returned": out, "deletes": [c for c in calls if c["method"] == "DELETE"]}))
`);
assert.equal(rel.returned, false, 'a release whose ref names another run reports that it did not release (' + JSON.stringify(rel) + ')');
assert.deepEqual(rel.deletes, [], 'and deletes nothing (' + JSON.stringify(rel) + ')');

const own = drive(`
calls = []
state = {"message": "land lock 2026-12-22T21:29:00Z by w12/round-9 unit all pid 1 run this-run", "gone": False}
def api(method, path, body=None, tok=None, quiet=False):
    calls.append({"method": method, "path": path})
    if method == 'GET' and '/git/ref/' in path:
        if state["gone"]:
            import urllib.error
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {"object": {"sha": "e" * 40}}
    if method == 'GET' and '/git/commits/' in path:
        return {"message": state["message"], "committer": {"date": "2026-12-22T21:29:00Z"}}
    if method == 'DELETE':
        state["gone"] = True
        return {}
    return {}
m.api = api
m.stop_heartbeat = lambda: None
m.RUN_ID = "this-run"
m._RELEASED = False
out = m.release_lock("tok")
print(json.dumps({"returned": out, "deletes": [c for c in calls if c["method"] == "DELETE"]}))
`);
assert.equal(own.returned, true, 'a release whose ref names this run releases it (' + JSON.stringify(own) + ')');
assert.equal(own.deletes.length, 1, 'and deletes exactly once (' + JSON.stringify(own) + ')');


// 3. clearing a dead lock is a compare-and-swap: a clear that races another waiter leaves the fresh holder's lock alone
const cas = drive(`
import urllib.error
calls = []
reads = {"n": 0}
def api(method, path, body=None, tok=None, quiet=False):
    calls.append({"method": method, "path": path})
    if method == 'GET' and '/git/ref/' in path:
        reads["n"] += 1
        sha = "a" * 40 if reads["n"] == 1 else "b" * 40   # the ref changed between the decision and the clear
        return {"object": {"sha": sha}}
    if method == 'GET' and '/git/commits/' in path:
        return {"message": "land lock 2026-12-22T16:03:16Z by w13/13357 unit all pid 99 run dead-run",
                "committer": {"date": "2026-12-22T16:03:16Z"}}
    if method == 'DELETE':
        return {}
    return {}
m.api = api
m.branch_ref_present = lambda root, branch: False
m.round_on_main = lambda number, root: False
m.claim_is_gone = lambda number, tok: True
out = m.break_if_abandoned("/home/sandbox/vp", "tok")
print(json.dumps({"returned": out, "deletes": [c for c in calls if c["method"] == "DELETE"]}))
`);
assert.equal(cas.returned, false, 'a clear whose ref changed underneath it does nothing (' + JSON.stringify(cas) + ')');
assert.deepEqual(cas.deletes, [], 'and deletes no ref at all (' + JSON.stringify(cas) + ')');

console.log('PASS the beat decides liveness, a merged round cannot break a beating holder, and a release leaves another run\'s lock alone');
