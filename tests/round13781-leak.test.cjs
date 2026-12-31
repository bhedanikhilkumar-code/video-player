// Round 13781 (w4): a version the landing allocated goes back when the landing does not merge.
//
// From main, on the refs: refs/versions named v62.4 through v62.8 while main's package.json said 62.3.0, and v62.9 was w11's marker
// for a round dropped an hour later. claim_version's own line said the ref "stays even if the round is abandoned", which was true
// when the only way to get a version was to be named by one - and became a leak the moment the landing started allocating. This
// drives claim_version and stop() together.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import contextlib, importlib.util, io, json, sys
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
r = {'has': hasattr(m, 'release_allocated_version') and hasattr(m, 'claim_version')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)

def wire(version='62.9'):
    calls = []
    def fake(method, path, body=None, tok=None, quiet=False):
        calls.append(method + ' ' + path)
        if '/git/ref/heads/main' in path:
            return {'object': {'sha': 'a' * 40}}
        if method == 'GET' and '/commits/' in path:
            return {'commit': {'tree': {'sha': 'b' * 40}}}
        if method == 'POST' and path.endswith('/git/commits'):
            return {'sha': 'c' * 40}
        return {}
    m.api = fake
    m.api.__module__ = m.__name__
    m.api.__name__ = 'api'
    m.token = lambda: 'tok'
    m.next_version = lambda root, tok: version
    m.tags_on_origin = lambda root: []
    m.identity_tag = lambda: ''
    m._ALLOCATED_VERSION = None
    m._CLAIMED_VERSION = None
    m._PHASE['merged'] = False
    return calls

def stop_now(msg):
    buf = io.StringIO()
    code = 0
    with contextlib.redirect_stdout(buf):
        try:
            m.stop(2, msg)
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 1
    return {'code': code, 'said': buf.getvalue()}

calls = wire()
m.claim_version('tok', '.', 13777, 'w4', 'probe')
claimed = m._ALLOCATED_VERSION
out = stop_now('the gate refused')
r['allocated'] = {'version': claimed, 'deleted': [c for c in calls if c.startswith('DELETE')],
                  'left': m._ALLOCATED_VERSION, 'said': out['said'], 'code': out['code']}

calls = wire()
m.claim_version('tok', '.', 13777, 'w4', 'probe')
m._PHASE['merged'] = True
r['merged'] = {'deleted': [c for c in calls if c.startswith('DELETE')], 'left': m._ALLOCATED_VERSION}

calls = wire()
m._ALLOCATED_VERSION = None
m._CLAIMED_VERSION = '62.4'
m._PHASE['merged'] = False
r['named'] = {'released': m.release_allocated_version('x'), 'deleted': [c for c in calls if c.startswith('DELETE')]}

calls = wire()
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.claim_version('tok', '.', 13777, 'w4', 'probe')
r['line'] = [l for l in buf.getvalue().splitlines() if 'rides with number' in l]
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no way to give an allocated version back');

assert.equal(r.allocated.version, '62.9', 'the allocation did not record the version: ' + JSON.stringify(r.allocated));
assert.deepEqual(r.allocated.deleted, ['DELETE /repos/bhedanikhilkumar-code/video-player/git/refs/versions/62.9'],
  'an allocated version was not given back when the landing aborted: ' + JSON.stringify(r.allocated));
assert.equal(r.allocated.left, null, 'the landing still thinks it holds a version it gave back');
assert.match(r.allocated.said, /gave back version 62\.9/, 'the landing did not say it gave the version back: ' + r.allocated.said.slice(-400));
assert.equal(r.allocated.code, 2, 'the abort lost its exit code');

assert.deepEqual(r.merged.deleted, [], 'a landing that merged gave its version back: ' + JSON.stringify(r.merged));
assert.equal(r.merged.left, '62.9', 'a landing that merged forgot the version it holds');

assert.equal(r.named.released, false, 'a named version was released by a landing that never allocated it');
assert.deepEqual(r.named.deleted, [], 'a named version ref was deleted: ' + JSON.stringify(r.named.deleted));

assert.ok(r.line.length === 1 && /goes back if this landing does not merge/.test(r.line[0]),
  'the claim line still promises the ref stays for an abandoned round: ' + JSON.stringify(r.line));

console.log('PASS an allocated version is given back on an abort and kept on a merge, a named one is never touched, and the claim line says so');
