// GUARD-BUDGET: 20 s - it imports land.py and sweep-guards.py and reads one guard's source; nothing is spawned.
//
// Round 13459 (w9): the gate cannot see a script it guards, and a sweep disagrees with a landing about how long a guard has.
//
// 13385 changed scripts/prepush-check.sh by 27 lines, did not update tests/prepush-check.test.cjs, and its sample was empty -
// "0 of 0 guards name it" - because the selection keeps the basenames of touched files whose extension is in
// GUARDED_EXTENSIONS, and .sh is not in that tuple. The guard does name the script (line 19, inside path.join), so the
// basename match was never the problem: the extension filter was.
//
// The second half is the budget. sweep-guards.py gives a guard that declares nothing five seconds, while a landing gives a
// .browser.cjs sixty. 6205 of the 6318 browser guards declare nothing, so in a sweep almost every one of them is killed
// rather than measured - and a killed guard records as nothing, which is unmeasured rather than red.
//
// This guard fails on the base on both counts: .sh is not guarded, and the two defaults disagree by twelve.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import glob, importlib.util, json, os, sys

root = sys.argv[1]

def load(name, rel):
    spec = importlib.util.spec_from_file_location(name, os.path.join(root, rel))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

land = load('landmod', 'scripts/land.py')
sweep = load('sweepmod', 'scripts/sweep-guards.py')

out = {}

# the selection, exactly as the sampler does it
GUARDED = land.GUARDED_EXTENSIONS
out['guarded'] = list(GUARDED)
touched = {os.path.basename(f) for f in ['scripts/prepush-check.sh', 'scripts/fake-landing.py'] if f.endswith(GUARDED)}
out['touched'] = sorted(touched)
guard_src = open(os.path.join(root, 'tests', 'prepush-check.test.cjs'), encoding='utf-8').read()
out['guard_is_a_candidate'] = any(name in guard_src for name in touched)

# the two defaults, for guards that declare nothing
def first_undeclared(pattern):
    for p in sorted(glob.glob(os.path.join(root, 'tests', pattern))):
        if 'GUARD-BUDGET' not in open(p, encoding='utf-8').read()[:4000]:
            return p
    return None

browser = first_undeclared('*.browser.cjs')
node = first_undeclared('*.test.cjs')
for key, p in (('browser', browser), ('node', node)):
    src = open(p, encoding='utf-8').read()
    out[key + '_file'] = os.path.relpath(p, root)
    out[key + '_sweep'] = sweep.declared_budget(p)
    out[key + '_land'] = land.guard_budget(src, rel=os.path.relpath(p, root))
print(json.dumps(out))
`;

const py = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8' });
assert.equal(py.status, 0, 'both modules should load: ' + (py.stderr || py.stdout).slice(-2000));
const out = JSON.parse(py.stdout.trim().split('\n').pop());

// a landing that changes a script must sample the guard that names it
assert.ok(out.guarded.includes('.sh'),
  'a .sh file is not a guarded extension, so a landing that changes a script samples nothing: ' + JSON.stringify(out.guarded));
assert.ok(out.touched.includes('prepush-check.sh'),
  'scripts/prepush-check.sh should put its basename in the touched set: ' + JSON.stringify(out.touched));
assert.equal(out.guard_is_a_candidate, true,
  'tests/prepush-check.test.cjs names the script, so it has to be a candidate when the script is touched');

// a sweep and a landing must agree about how long a guard that declares nothing has
assert.equal(out.browser_sweep, out.browser_land,
  'the sweep gives ' + out.browser_file + ' ' + out.browser_sweep + ' s where a landing gives it ' + out.browser_land + ' s');
assert.equal(out.node_sweep, out.node_land,
  'the sweep gives ' + out.node_file + ' ' + out.node_sweep + ' s where a landing gives it ' + out.node_land + ' s');

console.log('OK the gate sees a touched script, and the sweep and the landing agree on a guard\'s default: '
  + out.browser_file + ' gets ' + out.browser_land + ' s in both, ' + out.node_file + ' gets ' + out.node_land + ' s in both');
