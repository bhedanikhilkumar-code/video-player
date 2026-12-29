// GUARD-BUDGET: 15 s - one python driver, and it finishes in about 1 s.
//
// Round 12817 (w4): the gate report carries every round of a stack, and the finish rebuilds them.
//
// Round 12806 fixed a stack finishing as ONE commit: --from-gate rebuilt the file list and not the rounds, so the commit
// loop never ran and two rounds landed under the first round's subject. 12774 landed that way - seven files and 124
// insertions in one commit. It landed without a guard, so this holds it still: the report keeps every round with its own
// three message files and its own expanded file list, and the finish adopts them rather than inventing a single round.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

rounds = [
    {'message_file': 'm1.txt', 'title_file': 't1.txt', 'body_file': 'b1.txt', 'files': ['tests/a.cjs'],
     'prep': 'python3 prep-a.py', 'delete': ['old-a.js'], 'test': ['tests/a.cjs'], 'patch': ['patch-a.py'], 'stray': 'drop me'},
    {'message_file': 'm2.txt', 'title_file': 't2.txt', 'body_file': 'b2.txt', 'files': ['tests/b.cjs'],
     'prep': 'python3 prep-b.py', 'test': ['tests/b.cjs']},
]
out = {}
out['report'] = land._rounds_for_report(rounds)
out['keys'] = sorted(out['report'][0].keys())
out['none'] = land._rounds_for_report(None)
out['empty'] = land._rounds_for_report([])

class Args(object):
    pass

a = Args()
a.rounds = None
a.files = []
a.delete = []
a.patch = []
a.test = []
a.branch = None
a.base = None
a.message_file = None
a.title_file = None
a.body_file = None
rep = {'rounds': out['report'], 'files': ['tests/a.cjs', 'tests/b.cjs'], 'delete': ['old-a.js'], 'patch': ['patch-a.py'],
       'test': ['tests/a.cjs', 'tests/b.cjs'], 'branch': 'w4/stack', 'base': '0' * 40,
       'message_file': 'm1.txt', 'title_file': 't1.txt', 'body_file': 'b1.txt'}
out['took'] = land.adopt_gate_report(a, rep)
out['adopted'] = len(a.rounds or [])
out['adopted_first'] = (a.rounds or [{}])[0].get('message_file')
out['adopted_files'] = list(a.files or [])
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-600));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.report.length, 2, 'the report carries both rounds: ' + JSON.stringify(r.report));
assert.deepEqual(r.keys, ['body_file', 'delete', 'files', 'message_file', 'patch', 'prep', 'test', 'title_file'],
  'a round carries exactly what a finish needs: ' + JSON.stringify(r.keys));
assert.equal(r.report[0].message_file, 'm1.txt', 'round one keeps its own message');
assert.equal(r.report[1].message_file, 'm2.txt', 'round two keeps its own message, which is the fault 12774 landed with');
assert.deepEqual(r.report[1].files, ['tests/b.cjs'], 'each round keeps its own expanded file list: ' + JSON.stringify(r.report[1].files));
assert.equal(r.report[0].stray, undefined, 'a key a finish does not need is not carried');
assert.deepEqual(r.none, [], 'no rounds is an empty list');
assert.deepEqual(r.empty, [], 'an empty stack is an empty list');

assert.ok(r.took.includes('rounds'), 'the finish adopts the rounds from the report: ' + JSON.stringify(r.took));
assert.equal(r.adopted, 2, 'and it adopts both of them, not one: ' + r.adopted);
assert.equal(r.adopted_first, 'm1.txt', 'the first round it adopts is the first round gated');
assert.deepEqual(r.adopted_files, ['tests/a.cjs', 'tests/b.cjs'], 'the finish commits the files the gate approved: ' + JSON.stringify(r.adopted_files));

console.log('round 12817: the gate report carries every round of a stack, and the finish rebuilds them');
