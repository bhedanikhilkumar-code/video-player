// Round 13560 (w4): a call is classified by its own arguments, and a guard with no budget is priced at the default it gets.
//
// Two figures the sample was built on did not measure what they were printed about, and both of them hid the same guard.
//
// THE DRIVING TEST matched a touched name anywhere within 400 characters of a call. Every node guard starts with requires and
// names the file it is about near the top, so a guard that READS land.py was classified a spawner by the require two lines
// above it - 13532 imports land.py as a module and was one of them, which is why the sample that landed the revert never
// picked it. The test reads the call's own argument list now, and require() is not a driving call.
//
// THE WORST CASE passed `room` in as the budget an undeclared guard gets, so every guard that declares nothing was priced at
// zero seconds. This guard drives guards_naming over a fixture with one such guard and asserts the sentence prices it at the
// default it is actually run with - 30 s.
//
// The three cases that must ACCEPT: a guard that spawns the script by name in its arguments is driving it and stays a
// candidate for the sample; a guard that spawns something else and mentions the script in a comment is not; and the fixture
// guard still runs, so the pricing is measured on a sample that happened rather than on an empty one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const tmp = '/tmp/vp-classify-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'scripts', 'land.py'), 'print("the shared script")\n');

// One guard that drives the script and declares no budget: the sentence has to price it at the default.
fs.writeFileSync(path.join(tmp, 'tests', 'round1-spawns.test.cjs'),
  "// no GUARD-BUDGET line on purpose: this guard is the undeclared case\n" +
  "const { spawnSync } = require('node:child_process');\n" +
  "spawnSync('node', ['-e', 'process.exit(0)', 'land.py'], { cwd: __dirname });\n");

const probe = `
import contextlib, importlib.util, io, json, os
os.environ['VP_CALL_BUDGET'] = '900'
os.environ['VP_GUARD_SAMPLE'] = '1'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
reader = ("const fs = require('node:fs');\\n"
          "const path = require('node:path');\\n"
          "const p = path.join(__dirname, '..', 'scripts', 'land.py');\\n"
          "const s = fs.readFileSync(p, 'utf8');\\n")
spawner = "const r = spawnSync('python3', [path.join(root, 'scripts', 'land.py')], { stdio: 'inherit' });\\n"
window_only = ("const r = spawnSync('node', ['tests/other.cjs']);\\n"
               "// land.py is the shared script this guard is about, and nothing here runs it\\n")
out = {}
out['reader_drives'] = m.drives_a_touched_file(reader, {'land.py'})
out['spawner_drives'] = m.drives_a_touched_file(spawner, {'land.py'})
out['window_only_drives'] = m.drives_a_touched_file(window_only, {'land.py'})
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    ran, skipped, failed = m.guards_naming(${JSON.stringify(tmp)}, ['scripts/land.py'], budget=None, env={}, jobs=2)
out['sentence'] = buf.getvalue()
out['ran'] = ran
out['failed'] = failed
print('PROBE' + json.dumps(out))
`;

const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + (run.stderr || '').slice(0, 900));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 400) + (run.stderr || '').slice(0, 400));
const out = JSON.parse(line.slice(5));

// A guard that requires fs and reads the script is not spawning it.
assert.equal(out.reader_drives, false,
  'a guard that requires node:fs and reads the shared script is not driving it - the require is not a spawn');

// A guard that spawns the script by name in the arguments is driving it, and stays a candidate for the sample.
assert.equal(out.spawner_drives, true,
  'a spawn whose own arguments name the script is driving it, and that has to keep counting');

// A mention inside a window is not an argument list.
assert.equal(out.window_only_drives, false,
  'a spawn of another file with the script named in a comment 100 characters later is not a driver of the script');

// The undeclared guard is priced at the budget it is actually run with, not at zero.
assert.match(out.sentence, /up to 30 s/,
  'the sample prices a guard that declares nothing at the default it runs with: ' + out.sentence);
assert.ok(!/up to 0 s/.test(out.sentence), 'an undeclared guard is never priced at zero: ' + out.sentence);

// And the pricing was measured on a sample that ran.
assert.ok(out.ran.indexOf('tests/round1-spawns.test.cjs') >= 0,
  'the fixture guard has to run for its price to mean anything: ' + JSON.stringify(out.ran));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a call is classified by its own arguments, and an undeclared guard is priced at 30 s');
