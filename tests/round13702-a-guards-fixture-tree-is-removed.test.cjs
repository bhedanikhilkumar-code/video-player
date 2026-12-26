// Round 13702 (w4): a landing removes the fixture trees its guards leave behind, and only its own.
//
// tests/fixture-repo.cjs builds a tree under /tmp per guard, and a guard killed at its budget leaves it: twenty of those put the
// box at 84% of its cap on 2026-12-22, and a full box fails the next landing with an error that says nothing about the cause.
// The tree now carries the pid of the guard that made it, removes itself on the way out, and the landing sweeps that pid's
// leftovers after the guard ends. This drives run_guard with a real node guard in both shapes - one that exits, one that is
// killed - and proves a tree belonging to another pid is left alone.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const fixture = path.join(root, 'tests', 'fixture-repo.cjs');

// The fixture module hands out a prefix that carries the guard's own pid.
const fr = require(fixture);
assert.equal(typeof fr.FIXTURE_PREFIX, 'string', 'the fixture module does not export its prefix');
assert.match(fr.FIXTURE_PREFIX, /^vp-fixture-\d+-$/, 'the fixture prefix does not carry a pid: ' + fr.FIXTURE_PREFIX);
assert.equal(fr.FIXTURE_PREFIX, 'vp-fixture-' + process.pid + '-', 'the prefix is not this process\'s pid');

const probe = `
import contextlib, importlib.util, io, json, os, shutil, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root = ${JSON.stringify(root)}
fixture = ${JSON.stringify(fixture)}
d = tempfile.mkdtemp()
def write(name, body):
    p = os.path.join(d, name)
    with open(p, 'w') as fh:
        fh.write(body)
    return p
tidy = write('tidy.cjs', "const fr = require(" + json.dumps(fixture) + ");\\n"
                        "const fs = require('fs'), os = require('os'), path = require('path');\\n"
                        "const dir = fs.mkdtempSync(path.join(os.tmpdir(), fr.FIXTURE_PREFIX));\\n"
                        "fs.writeFileSync(path.join(dir, 'marker'), 'x');\\n"
                        "console.log('DIR ' + dir);\\n")
leaky = write('leaky.cjs', "const fr = require(" + json.dumps(fixture) + ");\\n"
                          "const fs = require('fs'), os = require('os'), path = require('path');\\n"
                          "const dir = fs.mkdtempSync(path.join(os.tmpdir(), fr.FIXTURE_PREFIX));\\n"
                          "fs.writeFileSync(path.join(dir, 'marker'), 'x');\\n"
                          "console.log('DIR ' + dir);\\n"
                          "process.kill(process.pid, 'SIGKILL');\\n")
r = {}
def run(p):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code, took = m.run_guard(p, root, 30, None)
    out = m._LAST_GUARD_OUT or ''
    dirs = [l[4:].strip() for l in out.split('\\n') if l.startswith('DIR ')]
    return code, (dirs[0] if dirs else None), buf.getvalue()

code, dir_a, said_a = run(tidy)
r['tidy_code'] = code
r['tidy_dir'] = dir_a
r['tidy_exists'] = os.path.isdir(dir_a) if dir_a else None
r['tidy_sweep_line'] = 'removed' in said_a

code, dir_b, said_b = run(leaky)
r['leaky_code'] = code
r['leaky_dir'] = dir_b
r['leaky_exists'] = os.path.isdir(dir_b) if dir_b else None
r['leaky_sweep_line'] = 'removed' in said_b
r['leaky_said'] = said_b.strip().split('\\n')[-1][:200] if said_b.strip() else ''

decoy = os.path.join(tempfile.gettempdir(), 'vp-fixture-999999-decoy')
os.makedirs(decoy, exist_ok=True)
with open(os.path.join(decoy, 'keep'), 'w') as fh:
    fh.write('x')
run(tidy)
r['decoy_exists'] = os.path.isdir(decoy)
shutil.rmtree(decoy, ignore_errors=True)
shutil.rmtree(d, ignore_errors=True)
print('PROBE' + json.dumps(r))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((run.stdout || '') + (run.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

// ACCEPT: a guard that exits normally is still a pass, and its tree is gone - by the fixture's own exit handler.
assert.equal(c.tidy_code, 0, 'the tidy guard did not exit 0: ' + c.tidy_code);
assert.ok(c.tidy_dir, 'the tidy guard never printed its fixture tree');
assert.equal(c.tidy_exists, false, 'a tidy guard left its fixture tree behind: ' + c.tidy_dir);
// A killed guard cannot clean up after itself, so the landing does: the tree is gone after run_guard returns.
assert.ok(c.leaky_code !== 0 && c.leaky_code !== null, 'the leaky guard did not die on its own signal: ' + c.leaky_code);
assert.ok(c.leaky_dir, 'the leaky guard never printed its fixture tree');
assert.equal(c.leaky_exists, false, 'a killed guard\'s fixture tree survived the landing: ' + c.leaky_dir);
assert.ok(c.leaky_sweep_line, 'the landing swept a tree without saying so: ' + c.leaky_said);
// THE LIMIT: another lane's tree is not this landing's to remove.
assert.equal(c.decoy_exists, true, 'the sweep removed a fixture tree belonging to another pid');

console.log('PASS a tidy guard removes its own tree, a killed guard\'s tree is swept by the landing that ran it, and another ' +
  'pid\'s tree is left alone');
