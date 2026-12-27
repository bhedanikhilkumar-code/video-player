// Round 13595 (w4): a guard the harness starts runs with git's auto-gc off, and a caller's own git settings survive.
//
// Measured today: the same guard alone takes 26.0 s, at six-way 40.1 s, and 31.5 s at six-way with gc.auto=0 - git packing a
// loose-object pile inside the guard's timed window. The fix belongs in the environment the harness hands every guard it starts.
//
// This drives the real entry path: run_guard over a fixture guard that asks git what its own settings are and writes the answers
// to a file. The assertions are on what git reported inside that guard, not on anything run_guard prints.
// The case that must ACCEPT is a caller that already configures git: its entries are kept and gc.auto is appended beside them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-gcenv-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

// The fixture guard: record what git says about itself inside this process, then exit.
const ask = path.join(tmp, 'ask.test.cjs');
fs.writeFileSync(ask, [
  "const { execFileSync } = require('node:child_process');",
  "const fs = require('node:fs');",
  'const out = {};',
  "for (const key of ['gc.auto', 'core.pager']) {",
  '  try { out[key] = execFileSync(\'git\', [\'config\', \'--get\', key], { encoding: \'utf8\' }).trim(); }',
  '  catch (e) { out[key] = null; }',
  '}',
  "fs.writeFileSync(process.env.SEEN_FILE, JSON.stringify(out));",
].join('\n'));

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
os.environ['SEEN_FILE'] = ${JSON.stringify(path.join(tmp, 'seen1.json'))}
code, took = m.run_guard(${JSON.stringify(ask)}, ${JSON.stringify(root)}, 60.0, env=None)
print('PROBE' + json.dumps({'code': code, 'took': took}))
own = dict(os.environ)
own['SEEN_FILE'] = ${JSON.stringify(path.join(tmp, 'seen2.json'))}
own['GIT_CONFIG_COUNT'] = '1'
own['GIT_CONFIG_KEY_0'] = 'core.pager'
own['GIT_CONFIG_VALUE_0'] = 'cat'
code2, took2 = m.run_guard(${JSON.stringify(ask)}, ${JSON.stringify(root)}, 60.0, env=own)
print('PROBE2' + json.dumps({'code': code2, 'took': took2}))
`;

const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + ((run.stderr || '') + (run.stdout || '')).slice(0, 900));

const first = JSON.parse(fs.readFileSync(path.join(tmp, 'seen1.json'), 'utf8'));
assert.equal(first['gc.auto'], '0',
  'a guard the harness started did not see gc.auto=0 - it saw ' + JSON.stringify(first['gc.auto']) +
  '. Without it git packs the loose pile inside the guard\'s own timed window (40.1 s at six-way against 31.5 s with it off).');

const accepted = JSON.parse(fs.readFileSync(path.join(tmp, 'seen2.json'), 'utf8'));
assert.equal(accepted['gc.auto'], '0', 'the caller\'s own git settings dropped the gc.auto entry');
assert.equal(accepted['core.pager'], 'cat', 'the caller\'s own git setting was overwritten: ' + JSON.stringify(accepted['core.pager']));

console.log('PASS a guard the harness starts sees git auto-gc off, and a caller\'s own git settings survive');
