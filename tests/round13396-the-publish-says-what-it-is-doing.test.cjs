// Round 13396 (w11): the tag publish is three network calls that said nothing until all three finished, so a cut inside it
// read as a merge with no tag - 13376 at 21:47 and 13393 at 22:45 were both cut there, and a lane published the tag again by
// hand because the log was silent. And the lines that do exist had no flush=True, so a killed process lost them too.
// Measured on the base (d8d275ae): a child killed two seconds into the publish prints nothing at all - neither that it is
// publishing nor that it published - while the same child on this tree prints "publishing tag" before the first call and
// "published tag" once the calls return.
// The guard drives the real function: it stubs the network and the tag push, runs publish_release in a child, kills it, and
// reads what the child managed to say.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');

const CHILD = `
import sys, time, urllib.error
sys.path.insert(0, 'scripts')
import land

mode = sys.argv[1]
land.version_in_commit = lambda tok, sha: '52.9.0'
land.tag_name_for = lambda v: 'v52.9'

seen = {'gets': 0}

def api(method, path, body=None, tok=None, quiet=False):
    if method == 'GET':
        seen['gets'] += 1
        if seen['gets'] == 1:
            raise urllib.error.HTTPError(path, 404, 'Not Found', None, None)
        return {'object': {'sha': 'deadbeef' * 5}}
    return {}

land.api = api

def slow(tag, sha, tok, root):
    time.sleep(30)
    return True

def quick(tag, sha, tok, root):
    return True

land.signed_tag_push = slow if mode == 'slow' else quick
try:
    land.publish_release('tok', 'a' * 40)
except SystemExit:
    pass
time.sleep(30)
`;

function runKilled(mode, killAfterMs) {
  return new Promise((resolve) => {
    const child = spawn('python3', ['-c', CHILD, mode], { cwd: ROOT });
    let out = '';
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { out += d.toString(); });
    setTimeout(() => child.kill('SIGKILL'), killAfterMs);
    child.on('exit', () => resolve(out));
  });
}

(async () => {
  // 1. Killed inside the publish: the child must already have said it is publishing.
  const mid = await runKilled('slow', 2500);
  assert.ok(/land: publishing tag v52\.9 on aaaaaaaa/.test(mid),
    'a call cut inside the tag publish says it was publishing, so the log reads as an unfinished line and not as a merge with '
    + 'no tag. The child said: ' + JSON.stringify(mid.slice(0, 400)));
  assert.ok(!/land: published tag/.test(mid),
    'and it does not claim the tag was published while the first call is still running: ' + JSON.stringify(mid.slice(0, 400)));

  // 2. Killed after the publish returned: the line it printed must survive the kill, which needs the flush.
  const done = await runKilled('quick', 2500);
  assert.ok(/land: published tag v52\.9 on aaaaaaaa, annotated and SIGNED/.test(done),
    'the published line survives a killed process, so a lane reading a dead call can see what it published. The child said: '
    + JSON.stringify(done.slice(0, 400)));

  console.log('round13396: the publish says it is publishing before its first call, and its lines survive a kill');
})().catch((e) => { console.error('round13396 FAIL: ' + (e && e.message)); process.exit(1); });
