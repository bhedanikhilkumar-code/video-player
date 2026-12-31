// Round 11613 (worker 4), from main and w17: 11610 called branch_ref_present(root, holder) from inside acquire_lock, where root
// is not in scope - it is a local of main(). A lane that hit a 422 on a stale lock got "NameError: name 'root' is not defined"
// instead of the reason its lock was refused, which hides the cause and teaches the lane to retry the round.
//
// This drives the real acquire path with a stub api that refuses the first create, so the abandoned branch actually runs: the
// lock is broken, the lane says why, and it carries on and takes the lock in the same call.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rootarg-'));
const log = path.join(dir, 'calls.jsonl');
const stub = path.join(dir, 'stub.py');
fs.writeFileSync(stub, [
  'import json, os, urllib.error',
  "SHA = 'a' * 40",
  'def api(method, path, body=None, tok=None):',
  "    with open(os.environ['VP_STUB_LOG'], 'a') as fh:",
  "        fh.write(json.dumps({'method': method, 'path': path}) + '\\n')",
  "    if method == 'GET' and '/git/ref/heads/' in path:",
  "        return {'object': {'sha': SHA, 'type': 'commit'}}",
  "    if method == 'GET' and '/git/ref/locks/land' in path:",
  "        return {'object': {'sha': 'e' * 40, 'type': 'commit'}}",
  "    if method == 'GET' and '/commits/' in path:",
  "        return {'committer': {'date': '2020-01-01T00:00:00Z'}, 'commit': {'tree': {'sha': 'b' * 40}},",
  "                'sha': SHA, 'message': 'land lock 2020-01-01T00:00:00Z by round-that-died-xyz'}",
  "    if method == 'POST' and path.endswith('/git/commits'):",
  "        return {'sha': 'c' * 40}",
  "    if method == 'POST' and path.endswith('/git/refs'):",
  "        # the first create is refused because the dead lock is there, the second one wins",
  "        marker = os.path.join(os.path.dirname(os.environ['VP_STUB_LOG']), 'refused')",
  "        if not os.path.exists(marker):",
  "            open(marker, 'w').close()",
  "            raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)",
  "        return {'ref': 'refs/locks/land', 'object': {'sha': 'c' * 40}}",
  "    if method == 'DELETE':",
  "        return {}",
  '    return {}',
  '',
].join('\n'));

const file = path.join(dir, 'run.py');
fs.writeFileSync(file, `
import importlib.util, json, os
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
try:
    try:
        sha = m.acquire_lock('stub-token', 'round-this-lane', root='.')
    except TypeError:
        # the tree before this round: no root parameter, which is the shape that raised NameError in the wild
        sha = m.acquire_lock('stub-token', 'round-this-lane')
    print(json.dumps({'ok': True, 'sha': sha}))
except SystemExit as e:
    print(json.dumps({'ok': False, 'exit': e.code}))
except Exception as e:
    print(json.dumps({'ok': False, 'error': type(e).__name__ + ': ' + str(e)}))
`);
// Round 12792 (w16): land.py prints its own "land: ..." lines around the result now, so the last line of stdout is not
// always the JSON this guard writes. It takes the last line that parses as JSON and asserts on that; a run that printed
// no JSON at all still fails, with the tail of the output in the message.
const printed = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
  env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1', VP_LAND_API_STUB: stub, VP_STUB_LOG: log }) }).trim().split('\n');
let out = null;
for (let i = printed.length - 1; i >= 0; i--) {
  try { out = JSON.parse(printed[i]); break; } catch (e) {}
}
assert.ok(out, 'the run printed a JSON result: ' + printed.slice(-3).join(' | '));
const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];

assert.ok(!out.error, 'the abandoned branch runs without a NameError: ' + JSON.stringify(out));
assert.ok(out.ok, 'and the lane ends up holding the lock instead of being refused: ' + JSON.stringify(out));
assert.ok(calls.some(c => c.method === 'DELETE' && /git\/refs\/locks\/land$/.test(c.path)), 'it broke the dead lock: ' + JSON.stringify(calls));

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// Round NUMBER: the signature gained the units a round contends on (round 11618), so the rule is asserted against the
// signature as it stands - the function still takes the root it needs rather than reaching for a name that is not in scope.
// Round 14950 (w29): the signature gained the wait a landing may be given (round w13's lock wait), so the rule is asserted
// against the signature as it stands: the root is still a parameter, and nothing here reaches for a name from main().
assert.ok(/def acquire_lock\(tok, lane, root='\.', units=None(?:, wait=None)?\)/.test(src), 'acquire_lock takes the repo root it needs, rather than reaching for a name that is not in scope');
const abandoned = src.indexOf('lock_abandoned(age, holder, branch_ref_present(root, holder))');
const defn = src.indexOf('def acquire_lock(tok, lane');
assert.ok(abandoned > defn, 'and the abandoned check sits inside acquire_lock, where that root is now a parameter');
console.log('PASS the abandoned branch breaks a dead lock and takes it, with no NameError (' + calls.length + ' calls)');
