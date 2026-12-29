// Round w13c (w13), from main and w17's post-14433 abort: two lanes read the same next version, one claims it, and the
// other aborted the whole landing with "version v93.1 was claimed by another lane between the read and the claim". The
// next version is what the abort told the lane to go and get, and the landing already holds the lock that makes the
// version space safe to read again - so it takes it here, three tries, instead of spending the round.
//
// Both halves are driven through the real claim_version with a stub api:
//   one collision -> the landing claims the NEXT version and returns it, saying why it moved
//   three in a row -> it still stops, because the version space itself is not keeping up with this call
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verclaim-'));
const run = path.join(dir, 'run.py');
fs.writeFileSync(run, `
import contextlib, importlib.util, io, json, sys, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

HEADERS = {'x-ratelimit-remaining': '4700'}
COLLIDE = int(sys.argv[1])
offered = ['93.1', '93.2', '93.3', '93.4']
state = {'refs': [], 'n': 0, 'versions': list(offered)}

def refusal(code, msg):
    raise urllib.error.HTTPError('https://api.github.com/x', code, 'x', HEADERS, io.BytesIO(('{"message":"%s"}' % msg).encode()))

def fake_api(method, path_, body=None, tok=None, quiet=False):
    if method == 'GET' and path_.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if method == 'GET' and '/commits/' in path_:
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if method == 'POST' and path_.endswith('/git/commits'):
        return {'sha': 'c' * 40}
    if method == 'POST' and path_.endswith('/git/refs'):
        ref = (body or {}).get('ref', '')
        state['refs'].append(ref)
        state['n'] += 1
        if state['n'] <= COLLIDE:
            refusal(422, 'Reference already exists')
        return {}
    return {}

m.api = fake_api
# The read is what a racing lane and this one both do: the stub hands out the next version from a queue, so a lane that
# re-reads after losing the race sees the version the winner took gone from the queue.
m.next_version = lambda root, tok: state['versions'].pop(0)
m.tags_on_origin = lambda root: []
m.identity_tag = lambda: ''

stopped = {}
def fake_stop(code, why, extra=None):
    stopped['code'] = code
    stopped['why'] = why
    raise RuntimeError('stopped')
m.stop = fake_stop

buf = io.StringIO()
got = {}
with contextlib.redirect_stdout(buf):
    try:
        got['version'] = m.claim_version('t', '.', 14450, 'w13', 'allocated by the landing')
    except RuntimeError:
        got['stopped'] = True
print(json.dumps({'got': got, 'refs': state['refs'], 'stop': stopped, 'lines': [l for l in buf.getvalue().splitlines() if l.strip()]}))
`);

function drive(collide) {
  const raw = execFileSync('python3', [run, String(collide)], { cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());
}

// One lane got there first: this landing moves to the next version and keeps its round.
const once = drive(1);
assert.ok(!once.got.stopped, 'a lost claim does not stop the landing: ' + JSON.stringify(once.stop));
assert.equal(once.got.version, '93.2', 'it claims the next version, not the one that was taken: ' + JSON.stringify(once.got));
assert.deepEqual(once.refs, ['refs/versions/93.1', 'refs/versions/93.2'], 'and the ref it tried second is the next version');
assert.ok(once.lines.some((l) => /version 93\.1 was claimed by another lane between the read and the claim, so this landing takes the next one/.test(l)),
  'it says which version it lost and that it is moving on: ' + JSON.stringify(once.lines));

// Three in a row: the version space is not keeping up with this call, and the landing stops rather than looping.
const thrice = drive(3);
assert.ok(thrice.got.stopped, 'three collisions in a row still stop the round: ' + JSON.stringify(thrice.got));
assert.equal(thrice.stop.code, 2, 'as the version stop it always was: ' + JSON.stringify(thrice.stop));
assert.ok(/claimed by another lane between the read and the claim/.test(thrice.stop.why || ''), 'in the same words: ' + JSON.stringify(thrice.stop.why));
assert.equal(thrice.refs.length, 3, 'after three tries, not one and not forever: ' + JSON.stringify(thrice.refs));

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/for _try in range\(3\):/.test(src), 'the retry is three tries in the claim itself');
console.log('PASS a lost version claim takes the next version and a third collision still stops');
