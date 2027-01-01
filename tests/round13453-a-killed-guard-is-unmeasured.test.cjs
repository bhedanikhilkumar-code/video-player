// GUARD-BUDGET: 30 s - it builds one throwaway repo and runs the base pass over three guards with a fake runner.
//
// Round 13453 (w9): a guard killed on the base pass is unmeasured, not inherited.
//
// guards_failing_on_base returned a guard it killed as red on the base. Red on the base is the waived list, so a guard too
// slow to fit its own declared budget - 7518 declares 30 s and takes ~85 s - was inherited as if main were red, and its
// failure on this tree was waived. That is a landing going green having measured nothing while the log claims main was red.
//
// This guard holds the repair: a kill is its own bucket, it is never a red, and the landing says "sampled a hole" with the
// guard's name in it. The slow guard here is killed by a runner that raises TimeoutExpired, so the proof does not depend on
// a real browser guard happening to be slow tonight.
//
// It fails on the base twice over: guards_failing_on_base returns two values there, and killed_sentence does not exist.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

root = sys.argv[1]
spec = importlib.util.spec_from_file_location('landmod', os.path.join(root, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

work = tempfile.mkdtemp(prefix='killedguard-')

def git(*args):
    r = subprocess.run(['git'] + list(args), cwd=work, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('git %s failed: %s' % (' '.join(args), r.stderr))
    return r.stdout

git('init', '-q')
git('config', 'user.email', 'lane@example.invalid')
git('config', 'user.name', 'lane')

def write(rel, text):
    p = os.path.join(work, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(text)

write('tests/guard-slow.test.cjs', 'process.exit(0)\n')
write('tests/guard-red.test.cjs', 'process.exit(1)\n')
write('tests/guard-green.test.cjs', 'process.exit(0)\n')
git('add', '-A')
git('commit', '-q', '-m', 'base')
base = git('rev-parse', 'HEAD').strip()
write('README.md', 'head\n')
git('add', '-A')
git('commit', '-q', '-m', 'head')

class Done(object):
    def __init__(self, rc):
        self.returncode = rc

def runner(p):
    name = os.path.basename(p)
    if name == 'guard-slow.test.cjs':
        raise subprocess.TimeoutExpired(cmd='node', timeout=1)
    return Done(1 if name == 'guard-red.test.cjs' else 0)

rels = ['tests/guard-slow.test.cjs', 'tests/guard-red.test.cjs', 'tests/guard-green.test.cjs']
out = {}
red, unmeasured, killed = land.guards_failing_on_base(work, base, rels, runner=runner)
killed = set(killed or ())
out['red'] = sorted(red or [])
out['killed'] = sorted(killed)
out['unmeasured'] = sorted(unmeasured or [])

# the split the gate takes its decision from, with the kills taken out of the waived set first
failed = ['tests/guard-slow.test.cjs', 'tests/guard-red.test.cjs']
caused, inherited, fixed = land.split_guard_failures(
    [g for g in failed if g not in killed], [g for g in (red or []) if g not in killed], [])
out['caused'] = caused
out['inherited'] = inherited
out['hole_sentence'] = land.killed_sentence([g for g in failed if g in killed], base)
print(json.dumps(out))
`;

const py = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8' });
assert.equal(py.status, 0, 'the base pass should run: ' + (py.stderr || py.stdout).slice(-2000));
const out = JSON.parse(py.stdout.trim().split('\n').pop());

// the kill is its own bucket, and it is NOT a red: this is the whole round
assert.deepStrictEqual(out.killed, ['tests/guard-slow.test.cjs'], 'the slow guard should be reported as killed');
assert.ok(!out.red.includes('tests/guard-slow.test.cjs'),
  'a killed guard must not be reported as red on the base, which is the waived list: ' + JSON.stringify(out.red));
assert.ok(!out.unmeasured.includes('tests/guard-slow.test.cjs'),
  'the wall was not the reason it went unmeasured, the kill was: ' + JSON.stringify(out.unmeasured));

// a real red on the base is still inherited, and a kill is not
assert.deepStrictEqual(out.inherited, ['tests/guard-red.test.cjs'],
  'only the guard that actually fails on the base is inherited: ' + JSON.stringify(out.inherited));
assert.ok(!out.inherited.includes('tests/guard-slow.test.cjs'), 'a kill must never be inherited');
assert.deepStrictEqual(out.caused, [], 'nothing here is this landing\'s to fix: ' + JSON.stringify(out.caused));

// and the landing says so loudly, by name, in land.py's own words
assert.match(out.hole_sentence, /sampled a hole/, 'the sentence has to call it a hole: ' + out.hole_sentence);
assert.match(out.hole_sentence, /guard-slow/, 'the sentence has to name the guard: ' + out.hole_sentence);
assert.match(out.hole_sentence, /not evidence that the base is red/i,
  'the sentence has to say a kill is not evidence: ' + out.hole_sentence);

console.log('OK killed guards are unmeasured: ' + out.killed.join(', ') + ' is a hole, not an inherited red');
