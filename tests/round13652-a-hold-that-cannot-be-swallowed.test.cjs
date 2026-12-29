// Round 13652 (w4): the lock's take is printed when it is taken, and the hold is printed even when the release is not the
// first one in the process.
//
// 13649 put the hold line at the release. Its own landing printed no hold line with the lock clearly taken and given back, and
// the reason is the early return at the top of release_lock - a bookkeeping release earlier in the process makes the real one
// return before the print. A measurement that can be silently skipped is not a measurement.
//
// This drives the real entry path: acquire_lock, then release_lock TWICE (the second is the bookkeeping call a landing makes),
// against a stub. The assertions are on what a lane can read off its log: a take time, one hold line, and a hold that agrees
// with the two clock times.
// The case that must ACCEPT is a release with no take: it must print nothing rather than a nonsense duration.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lockhold2-'));
const stub = path.join(tmp, 'stub.py');
fs.writeFileSync(stub, [
  'import os',
  'def api(method, path, body=None, tok=None, quiet=False):',
  '    if path.endswith("/git/ref/heads/main"):',
  '        return {"object": {"sha": "a" * 40}}',
  '    if "/commits/" in path and method == "GET":',
  '        return {"commit": {"tree": {"sha": "b" * 40}}, "message": "land lock by w4/round-probe unit tooling pid 1 run deadbeef"}',
  '    if path.endswith("/git/commits") and method == "POST":',
  '        return {"sha": "c" * 40}',
  '    if path.endswith("/git/refs") and method == "POST":',
  '        return {"ref": "refs/locks/land", "object": {"sha": "c" * 40}}',
  '    if "/git/ref/" in path and method == "GET":',
  '        return {"object": {"sha": "c" * 40}}',
  '    if method == "DELETE":',
  '        return {}',
  '    return {}',
].join('\n'));

const probe = (take) => `
import importlib.util, os, json, io, contextlib
os.environ['VP_CALL_BUDGET'] = '900'
os.environ['VP_LAND_API_STUB'] = ${JSON.stringify(stub)}
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    if ${take}:
        m.acquire_lock('tok', 'w4/round-probe', root=${JSON.stringify(tmp)})
    m.release_lock('tok', landed='the probe', lane='w4/round-probe')
    m.release_lock('tok', landed='the probe', lane='w4/round-probe')
print('PROBE' + json.dumps({'out': buf.getvalue()}))
`;
const run = (take) => {
  const r = spawnSync('python3', ['-c', probe(take)], { cwd: root, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
  assert.ok(line, 'the probe printed no result (' + take + '): ' + out.slice(0, 900));
  return JSON.parse(line.slice(5)).out;
};

// 1. The take is printed when it happens, and the hold survives a second release.
const said = run('True');
const takes = said.match(/took the landing lock at \d\d:\d\d:\d\d/g) || [];
assert.equal(takes.length, 1, 'the take is not printed exactly once: ' + said.slice(0, 600));
const holds = said.match(/held the landing lock for [0-9.]+ s \(taken (\d\d:\d\d:\d\d), given back (\d\d:\d\d:\d\d)\)/g) || [];
assert.equal(holds.length, 1,
  'the hold line is not printed exactly once across two releases - the bookkeeping release is what swallowed it: ' + said.slice(0, 800));

const m = holds[0].match(/for ([0-9.]+) s \(taken (\d\d:\d\d:\d\d), given back (\d\d:\d\d:\d\d)\)/);
const secs = (s) => { const [h, mi, se] = s.split(':').map(Number); return h * 3600 + mi * 60 + se; };
let delta = secs(m[3]) - secs(m[2]);
if (delta < 0) delta += 86400;
assert.ok(Math.abs(delta - parseFloat(m[1])) <= 2,
  'the hold disagrees with its own clock times: ' + holds[0]);
assert.equal(takes[0].slice(-8), m[2], 'the take time and the hold line name different moments: ' + takes[0] + ' vs ' + holds[0]);

// 2. The accept case: a release with no take prints no hold - a duration from nowhere is worse than none.
const quiet = run('False');
assert.doesNotMatch(quiet, /held the landing lock for/,
  'a release with no take invented a hold: ' + quiet.slice(0, 400));

console.log('PASS the take is printed when it happens and the hold survives a second release, with no invented duration');
