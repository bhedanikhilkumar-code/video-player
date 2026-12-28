// Round 12575 (worker 4), from main and w12's two attempts: the lock ref was deleted while a landing held it, twice, within
// seconds of being taken - and the landing stopped both times, which is correct but costs the whole call. A ref that is gone is a
// ref nobody holds, so the beat takes it again and carries on; a refused re-point (w19's abort) gets the same treatment.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const scripts = path.join(root, 'scripts');

function beat(retakeWorks, body) {
  const why = JSON.stringify(body || '{"message": "Reference does not exist"}');
  const script = [
    'import sys, json, urllib.error',
    'sys.path.insert(0, ' + JSON.stringify(scripts) + ')',
    'import land',
    "land.REPO = 'owner/repo'; land.LOCK_PATH = 'locks/land'; land.LOCK_REF = 'refs/locks/land'",
    'posted = []',
    'def api(method, path, body=None, tok=None):',
    "    if method == 'GET':",
    "        return {'object': {'sha': 'a' * 40}}",
    "    if method == 'POST' and path.endswith('/git/commits'):",
    "        return {'sha': 'f' * 40}",
    "    if method == 'PATCH':",
    "        raise urllib.error.HTTPError(path, 422, 'gone', {}, __import__('io').BytesIO(" + why + ".encode()))",
    "    if method == 'POST' and path.endswith('/git/refs'):",
    '        posted.append(body)',
    '        if not ' + (retakeWorks ? 'True' : 'False') + ':',
    "            raise urllib.error.HTTPError(path, 422, 'taken', {}, __import__('io').BytesIO(b'{}'))",
    "        return {'ref': 'refs/locks/land'}",
    '    return {}',
    'land.api = api',
    'land._LOCK_LOST = False',
    "out = land.heartbeat_once('t', 'w4', '.')",
    'print(json.dumps({\'out\': str(out), \'lost\': bool(land._LOCK_LOST), \'posted\': len(posted)}))',
  ].join('\n');
  const res = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  return { status: res.status, text: (res.stdout || '') + (res.stderr || '') };
}

const ok = beat(true);
assert.equal(ok.status, 0, 'the beat ran: ' + ok.text);
const first = JSON.parse(ok.text.trim().split('\n').pop());
assert.equal(first.lost, false, 'a lock that can be taken again is not lost: ' + ok.text);
assert.equal(first.posted, 1, 'and it is taken again exactly once: ' + JSON.stringify(first));

const other = beat(true, '{"message": "Update is not a fast forward"}');
assert.equal(other.status, 0, 'the beat ran on a refused re-point: ' + other.text);
const third = JSON.parse(other.text.trim().split('\n').pop());
assert.equal(third.lost, false, 'a refused re-point is taken again too: ' + other.text);

const bad = beat(false);
assert.equal(bad.status, 0, 'the beat ran: ' + bad.text);
const second = JSON.parse(bad.text.trim().split('\n').pop());
assert.equal(second.lost, true, 'a lock that cannot be taken again is reported lost: ' + bad.text);

console.log('PASS a deleted lock is taken again, a refused re-point is taken again, and one that cannot be is still reported lost');
