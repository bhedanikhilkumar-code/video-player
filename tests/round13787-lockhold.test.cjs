// Round 13787 (w4): a beat that cannot re-point reads who holds the lock, and only gives up on somebody else's.
//
// From main and the fleet: a failed re-point cost w9 two landings, w15 one, 13763 two, and me one - every one of them a gate-green
// round with nothing committed. The code decided the lock was lost because the call failed; the lock's identity is the name on the
// commit it points at. This drives heartbeat_once() through every case: the re-take that succeeds, the re-take that fails with the
// lock naming this lane, the re-take that fails with the lock naming another lane, a 422 whose body says nothing with the lock
// naming this lane, and a lock that cannot be read at all.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import contextlib, importlib.util, io, json, sys, urllib.error
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
LANE = 'w4/round-13787'
r = {'has': hasattr(m, 'lock_names_lane') and hasattr(m, 'heartbeat_once')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)

def http(code, body):
    import email.message, io as _io
    return urllib.error.HTTPError('u', code, body, email.message.Message(), _io.BytesIO(body.encode()))

def beat(retake, holder, body='{"message":"Reference does not exist"}', readable=True):
    """One beat: the commit, the refused re-point, the re-take, and the read-back that decides the rest."""
    def fake_api(method, path, body_=None, tok=None, quiet=False):
        if method == 'POST' and path.endswith('/git/commits'):
            return {'sha': 'b' * 40}
        if method == 'PATCH' and '/git/refs/' in path:
            raise http(422, body)
        if method == 'POST' and path.endswith('/git/refs'):
            if retake:
                raise http(retake, '{"message":"Server Error"}')
            return {'ref': 'refs/locks/land', 'object': {'sha': 'b' * 40}}
        if method == 'GET' and '/git/ref/' in path:
            if not readable:
                raise http(500, '{"message":"Server Error"}')
            return {'ref': 'refs/locks/land', 'object': {'sha': 'c' * 40}}
        if method == 'GET' and '/git/commits/' in path:
            if not readable:
                raise http(500, '{"message":"Server Error"}')
            return {'sha': 'c' * 40, 'message': 'land lock 2026-12-24T00:00:00Z by ' + holder}
        return {}
    m.api = fake_api
    m.api.__module__ = m.__name__
    m.api.__name__ = 'api'
    m._LOCK_LOST = False
    m._BEAT_LOST.clear()
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        got = m.heartbeat_once('tok', LANE, 'd' * 40)
    said = buf.getvalue()
    return {'got': got, 'said': said, 'lost': m._LOCK_LOST, 'beat_lost': m._BEAT_LOST.is_set()}

r['retake_ok'] = beat(0, LANE)
r['retake_mine'] = beat(500, LANE)
r['retake_theirs'] = beat(500, 'w15/round-13742')
r['empty_body_mine'] = beat(0, LANE, body='{"message":"Update is not a fast forward"}')
r['unreadable'] = beat(500, LANE, readable=False)
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing cannot read who holds the lock, so a failed re-point still loses it');

const keeps = (c, name) => {
  assert.equal(c.got, 'b'.repeat(40), name + ': the landing gave up a lock it still holds: ' + JSON.stringify(c.got));
  assert.equal(c.lost, false, name + ': the landing marked the lock lost: ' + c.said.slice(-300));
  assert.equal(c.beat_lost, false, name + ': the landing set the beat-lost flag: ' + c.said.slice(-300));
  assert.ok(!/LOCK NOT BEATING/.test(c.said), name + ': the landing printed LOCK NOT BEATING: ' + c.said.slice(-300));
};

// The re-take that succeeds is unchanged.
assert.equal(r.retake_ok.got, 'b'.repeat(40), 'the re-take that succeeds stopped returning the fresh commit');
assert.match(r.retake_ok.said, /taken again .*beat goes on/, 'the re-take that succeeds stopped saying so: ' + r.retake_ok.said);

// The re-take fails and the lock names this lane: it is still this landing's.
keeps(r.retake_mine, 're-take 500, lock names this lane');
assert.match(r.retake_mine.said, /the lock names this lane/, 'it kept the lock without saying why: ' + r.retake_mine.said);

// The re-take fails and the lock names another lane: given up, with the line that says so.
assert.equal(r.retake_theirs.got, 'gone', 'a lock that names another lane was kept: ' + JSON.stringify(r.retake_theirs.got));
assert.equal(r.retake_theirs.lost, true, 'a lock that names another lane was not marked lost: ' + r.retake_theirs.said);

// A 422 whose body says nothing, with the lock naming this lane: the case that has no evidence in the call.
keeps(r.empty_body_mine, '422 with no evidence, lock names this lane');

// The lock cannot be read at all: keep beating rather than declare a loss nothing supports.
keeps(r.unreadable, 'lock unreadable');
assert.match(r.unreadable.said, /keeps beating/, 'it kept beating without saying why: ' + r.unreadable.said);

console.log('PASS a failed re-point keeps a lock that names this lane, keeps beating when the lock cannot be read, and still gives up a lock that names another lane');
