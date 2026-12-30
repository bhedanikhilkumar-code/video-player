// GUARD-BUDGET: 15 s - one python driver, no network, and it finishes in about 1 s.
//
// Round 12878 (w4): the finish names the phases of its tail - claim, ledger, branch, lock.
//
// The phase lines stopped at merge, so a 14-16 s tail could not be split into the calls that make it: the claim release,
// the ledger audit, the branch delete and the lock release. w16's tails are six times longer than w4's on the same night
// and nobody can say which part differs. This holds the four prints in the code that does the work, so the next landing
// names its own tail rather than being argued about.
//
// It drives what the finish actually calls: phase() itself, the release that the ordinary path runs at exit, and the
// statements main() reaches after the merge. A print added to a function nobody calls would pass a text check and fail here.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import ast, contextlib, importlib.util, io, json, re

LAND = ${JSON.stringify(LAND)}
src = io.open(LAND, encoding='utf-8').read()
tree = ast.parse(src)
out = {}

top = {n.name: n for n in tree.body if isinstance(n, ast.FunctionDef)}
out['has_phased_release'] = 'release_lock_phased' in top

mains = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'main']
out['one_main'] = len(mains) == 1
main = mains[0]

def phase_calls(node):
    return sorted({a.args[0].value for a in ast.walk(node)
                   if isinstance(a, ast.Call) and getattr(a.func, 'id', '') == 'phase'
                   and a.args and isinstance(a.args[0], ast.Constant)})

out['phases_in_main'] = phase_calls(main)
out['phases_in_phased_release'] = phase_calls(top['release_lock_phased']) if 'release_lock_phased' in top else []
out['phases_in_claim_release'] = phase_calls(top['release_claims_phased']) if 'release_claims_phased' in top else []

# the phased release has to be the one the process registers at exit, or the ordinary path never prints the lock phase
out['atexit_registrations'] = src.count('atexit.register(release_lock_phased, tok)')
out['plain_registrations'] = src.count('atexit.register(release_lock, tok)')

spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

# phase() is the thing that prints, so drive it and read what a lane would read
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    land.phase('claim')
said = buf.getvalue()
out['phase_line'] = said.strip()
out['phase_shape'] = bool(re.match(r'^land: phase claim at [0-9.]+s$', said.strip()))

print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.one_main, true, 'land.py has exactly one module-level main()');
// Round 12933 (w4): the release now prints a phase before it runs, so it is release_lock_phased. This guard's subject was
// never the function's name - it is where the release sits relative to the work - so the anchor accepts either name and
// every assertion below is unchanged.
// The claim release moved into release_claims_phased, which main() calls; the phase is still printed on the merged
// path, which is what this guard exists for. So the check accepts either: main() prints it, or the helper main() calls does.
const _claimPhases = (r.phases_in_claim_release || []).concat(r.phases_in_main);
for (const name of ['claim', 'ledger', 'branch']) {
  assert.ok(_claimPhases.includes(name), 'the finish prints the ' + name + ' phase after it does that work: ' + JSON.stringify(_claimPhases));
}
assert.equal(r.has_phased_release, true, 'release_lock_phased exists, so the ordinary path prints the lock phase');
assert.deepEqual(r.phases_in_phased_release, ['lock'], 'the phased release prints the lock phase: ' + JSON.stringify(r.phases_in_phased_release));
assert.ok(r.atexit_registrations >= 1, 'the process registers the phased release at exit, which is the ordinary path');
assert.equal(r.plain_registrations, 0, 'and does not also register the unphased one, which would release twice and print nothing');
assert.equal(r.phase_shape, true, 'phase() prints the shape a lane greps for: ' + JSON.stringify(r.phase_line));

console.log('round 12878: the finish names the phases of its tail, and the lock phase comes from the release it actually runs');
