// GUARD-BUDGET: 90 s
// Round w13, from main and w4's measured hang: the guard phase waits on a pipe nobody will close.
//
// A guard that launches a browser leaves a grandchild holding the write end of the guard's stdout. communicate() reads that
// pipe until EOF, and the EOF never comes - w4 measured land.py blocked in do_poll for 11 minutes with every guard it launched
// defunct and no live child of its own, which stopped every lane whose gate samples browser guards.
//
// The guard runs a child that starts a grandchild inheriting its stdout and exits at once, through land.py's own run_guard,
// and asks whether that came back as a guard that finished or as one that was killed for running over.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-pipehang-'));
const pidfile = path.join(dir, 'grandchild.pid');
const leaky = path.join(dir, 'leaky.cjs');
fs.writeFileSync(leaky, [
  "const { spawn } = require('node:child_process');",
  "const fs = require('node:fs');",
  '// the shape a browser takes: a grandchild that inherits the guard\'s stdout and outlives it',
  "const p = spawn('sleep', ['240'], { stdio: ['ignore', 'inherit', 'inherit'] });",
  'p.unref();',
  "fs.writeFileSync(" + JSON.stringify(pidfile) + ", String(p.pid));",
  "console.log('the guard itself is done');",
  'process.exit(0);',
  ''
].join('\n'));

const probe = [
  'import importlib.util, sys, json, time',
  '_land, _guard, _root = sys.argv[1], sys.argv[2], sys.argv[3]',
  'spec = importlib.util.spec_from_file_location("land", _land)',
  'm = importlib.util.module_from_spec(spec)',
  'sys.argv = ["land.py"]',
  'try:',
  '    spec.loader.exec_module(m)',
  'except SystemExit:',
  '    pass',
  'started = time.time()',
  'code, took = m.run_guard(_guard, _root, 20)',
  'print(json.dumps({"code": code, "took": took, "wall": round(time.time() - started, 1)}))',
  ''
].join('\n');

const out = spawnSync('python3', ['-c', probe, path.join(root, 'scripts', 'land.py'), leaky, dir],
  { encoding: 'utf8', timeout: 60000 });
const said = String(out.stdout || '') + String(out.stderr || '');
const m = said.match(/\{"code": [^}]*\}/);
assert.ok(m, 'the probe has to run through land.py\'s own run_guard: ' + said.slice(-800));
const got = JSON.parse(m[0]);
// clean up whatever the grandchild was, so a red run does not leave it behind
try {
  const gc = Number(fs.readFileSync(pidfile, 'utf8').trim());
  if (gc > 0) { try { process.kill(gc, 'SIGKILL'); } catch (e) { /* already gone */ } }
} catch (e) { /* no pid file */ }
assert.equal(got.code, 0,
  'a guard that exited has to come back as a guard that exited: this one was killed for running over its budget because the '
  + 'pipe stayed open behind it (' + JSON.stringify(got) + '). That is the hang w4 measured in the guard phase');
assert.ok(got.wall < 10,
  'and it has to come back at once rather than sit out its budget waiting for an EOF that a grandchild never sends: '
  + JSON.stringify(got));

console.log('ok - the guard phase does not wait on a pipe a browser left open');
