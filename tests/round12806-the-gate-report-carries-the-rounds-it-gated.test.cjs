// GUARD-BUDGET: 15 s - one python driver, six cases, and it finishes in about 1 s.
//
// Round 12806 (w4): the gate report carries the rounds it gated, and a split finish rebuilds them.
//
// Verified on 12774: a two-round stack gated as a stack and finished as ONE commit - seven files, 124 insertions, round
// one's subject - because --from-gate rebuilt the file list and not the rounds, so the commit loop never ran. Both changes
// landed correctly, which is what makes it dangerous: nothing failed, and the record says one round where two landed.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json, types
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

rounds = [
    {'message_file': '/tmp/r1-msg.txt', 'title_file': '/tmp/r1-title.txt', 'body_file': '/tmp/r1-body.txt',
     'files': ['index.html', 'app-1.aaaa1111bb.js'], 'delete': ['app-1.cccc2222dd.js'], 'test': ['tests/round1.cjs'],
     'patch': ['scripts/patch-1.py'], 'prep': 'python3 prep1.py 1'},
    {'message_file': '/tmp/r2-msg.txt', 'title_file': '/tmp/r2-title.txt', 'body_file': '/tmp/r2-body.txt',
     'files': ['scripts/land.py'], 'delete': [], 'test': ['tests/round1b.cjs'],
     'patch': ['scripts/patch-1.py'], 'prep': 'python3 prep2.py 1'},
]
carried = land._rounds_for_report(rounds)

args = types.SimpleNamespace(files=[], delete=[], patch=[], test=[], branch=None, base=None,
                             message_file=None, title_file=None, body_file=None, rounds=None)
took = land.adopt_gate_report(args, {'base': 'a' * 40, 'files': ['index.html'], 'delete': [], 'patch': [], 'test': [],
                                     'rounds': carried})
args2 = types.SimpleNamespace(files=[], delete=[], patch=[], test=[], branch=None, base=None,
                              message_file=None, title_file=None, body_file=None, rounds=None)
land.adopt_gate_report(args2, {'base': 'a' * 40, 'files': ['index.html'], 'delete': [], 'patch': [], 'test': []})
print('RESULT ' + json.dumps({
    'carried_count': len(carried),
    'carried_files': carried[0]['files'] if carried else [],
    'carried_prep_kept': carried[1]['prep'] if len(carried) > 1 else None,
    'adopted_rounds': len(args.rounds or []),
    'adopted_took': 'rounds' in took,
    'single_rounds': args2.rounds,
    'empty_report': land._rounds_for_report(None),
}))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-500));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.carried_count, 2, 'the report must carry both rounds, got ' + r.carried_count);
assert.deepEqual(r.carried_files, ['index.html', 'app-1.aaaa1111bb.js'],
  'the report must carry the expanded file list the gate approved, got ' + JSON.stringify(r.carried_files));
assert.equal(r.carried_prep_kept, 'python3 prep2.py 1', 'each round keeps its own prep, got ' + r.carried_prep_kept);
assert.equal(r.adopted_rounds, 2, 'a finish must rebuild the rounds from the report, got ' + r.adopted_rounds);
assert.equal(r.adopted_took, true, 'the finish must say it took the rounds from the report');
assert.equal(r.single_rounds, null, 'a report with no rounds must leave the stack path alone, got ' + JSON.stringify(r.single_rounds));
assert.deepEqual(r.empty_report, [], 'no rounds is an empty list, not None');

console.log('round 12806: the gate report carries the rounds it gated, and a split finish rebuilds them; a single round is untouched');
