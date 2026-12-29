// GUARD-BUDGET: 120 s
// Round w13, from main and w16's 15212: a guard that reads the landing lock is not run inside a landing.
//
// 11608's claim is that a free round never creates the lock. The gate samples guards while the landing holds that lock, so the
// guard fails there whatever the round did - and the landing is refused for "guards that pass on the base and fail on this
// tree". w16 measured both: PASS alone in 9.2 s, abort inside a landing. A guard that needs a free lock says so in its source
// and is left to the sweep, which runs outside a landing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const probe = [
  'import importlib.util, sys, json, io, contextlib',
  '_land, _root = sys.argv[1], sys.argv[2]',
  'spec = importlib.util.spec_from_file_location("land", _land)',
  'm = importlib.util.module_from_spec(spec)',
  'sys.argv = ["land.py"]',
  'try:',
  '    spec.loader.exec_module(m)',
  'except SystemExit:',
  '    pass',
  'ran = []',
  'def runner(path):',
  '    ran.append(path)',
  '    class R: returncode = 0',
  '    return R()',
  'buf = io.StringIO()',
  'with contextlib.redirect_stdout(buf):',
  '    m.guards_naming(_root, ["scripts/land.py"], budget=60, runner=runner, jobs=1)',
  'print(json.dumps({"ran": [p.rsplit("/", 1)[-1] for p in ran], "said": buf.getvalue()}))',
  ''
].join('\n');

const out = spawnSync('python3', ['-c', probe, path.join(root, 'scripts', 'land.py'), root],
  { encoding: 'utf8', timeout: 90000 });
const said = String(out.stdout || '') + String(out.stderr || '');
const m = said.match(/\{"ran": [\s\S]*\}$/m);
assert.ok(m, 'the probe has to call land.py\'s own guards_naming: ' + said.slice(-900));
const got = JSON.parse(m[0]);
const lockGuard = 'round11608-a-free-round-never-waits-for-the-lock.test.cjs';
assert.ok(!got.ran.includes(lockGuard),
  'a guard whose claim is about the landing lock must not be run inside a landing - it fails there whatever the round did, and '
  + 'the landing is refused for breaking it (w16: PASS alone, abort inside a landing). Ran: ' + got.ran.join(', '));
assert.match(got.said, /read the landing lock itself, so they are not run inside one/,
  'and the skip has to be said, because a skip nobody sees is how the rot starts: ' + got.said.slice(-600));
assert.ok(got.ran.length > 0,
  'the other guards still run - the skip is for the ones that need a free lock, not for the sample: ' + got.ran.join(', '));

console.log('ok - a guard that needs a free lock is left to the sweep');
