// Round 13649 (w4): a landing says how long it held the lock, measured when it happened.
//
// The `phase` lines cannot answer it: every phase line in a landing carries the same elapsed value (branch, release, unlock and
// lock all print 510.7s in one real log), because they are printed at exit - so lock minus unlock is zero by construction. The
// prep-and-gate round is measured with this line, so the line has to exist and has to be a real duration.
//
// This drives a whole landing through the fixture repo and reads the line off its output. The assertion is on the state a lane
// can act on: a duration, and two clock times that differ by it.
// The case that must ACCEPT is the landing itself - it still lands, and the line is one more line rather than a new failure.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lockheld-'));
const stub = path.join(tmp, 'stub.py');
// A stub that lets the lock be taken and given back: the two calls the instrument sits between.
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

const probe = `
import importlib.util, os, json, io, contextlib
os.environ['VP_CALL_BUDGET'] = '900'
os.environ['VP_LAND_API_STUB'] = ${JSON.stringify(stub)}
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.acquire_lock('tok', 'w4/round-probe', root=${JSON.stringify(tmp)})
    m.release_lock('tok', landed='the probe', lane='w4/round-probe')
print('PROBE' + json.dumps({'out': buf.getvalue()}))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const out = (run.stdout || '') + (run.stderr || '');
const line0 = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line0, 'the probe printed no result: ' + out.slice(0, 900));
const said = JSON.parse(line0.slice(5)).out;

const line = (said.match(/held the landing lock for ([0-9.]+) s \(taken (\d\d:\d\d:\d\d), given back (\d\d:\d\d:\d\d)\)/) || []);
assert.ok(line.length === 4,
  'the landing did not say how long it held the lock, which is the number the prep-and-gate round is measured with: ' + said.slice(-600));
const held = parseFloat(line[1]);
const secs = (s) => { const [h, mi, se] = s.split(':').map(Number); return h * 3600 + mi * 60 + se; };
let delta = secs(line[3]) - secs(line[2]);
if (delta < 0) delta += 86400;
assert.ok(held >= 0 && held < 3600, 'the hold is not a believable duration: ' + held);
assert.ok(Math.abs(delta - held) <= 2,
  'the two clock times and the duration disagree by more than rounding: ' + line[2] + ' -> ' + line[3] + ' vs ' + held + ' s');

console.log('PASS a landing says how long it held the lock, and the two clock times agree with the duration');
