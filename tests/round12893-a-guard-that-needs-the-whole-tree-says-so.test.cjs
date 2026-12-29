// GUARD-BUDGET: 15 s - one python driver over a scratch directory of three tiny files, no network.
//
// Round 12893 (w4): a guard that needs the whole tree says so, and the sweep says it did not run it.
//
// Measured at 05:14: twenty of twenty-one reds in the sweep were guards that could not run in the tree they were pointed at -
// two moving refs/heads/main, seventeen driving a landing or taking the lock. That is a property of the guard, and a guard
// knows it about itself. The sweep must not report those as red (the list becomes its own reflection) and must not drop them
// silently (a green sweep that lost a fifth of the tree is worse than a red one). It names them.
//
// The cases that must hold: a guard that declares GUARD-TREE: exclusive is exclusive; one that reaches for a shared ref
// without declaring is exclusive by classification; a plain guard is shared; a declaration wins over the classification in
// both directions; and the split keeps the order it was given and puts every name in exactly one list.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SWEEP = process.env.VP_SWEEP_PY || path.join(ROOT, 'scripts', 'sweep-guards.py');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sweeptree-'));
fs.mkdirSync(path.join(scratch, 'tests'));
const write = (name, body) => fs.writeFileSync(path.join(scratch, 'tests', name), body);

write('declared-exclusive.test.cjs', '// GUARD-BUDGET: 20 s\n// GUARD-TREE: exclusive\n// drives a landing\n');
write('declared-shared.test.cjs', '// GUARD-TREE: shared\n// it mentions refs/locks/land and still says it does not need it\n');
write('plain.test.cjs', '// an ordinary guard, nothing shared\n');
write('reaches-for-main.test.cjs', "// const out = run('git update-ref refs/heads/main abc');\n");
write('reaches-for-lock.test.cjs', "// const lock = 'refs/locks/land';\n");
write('reaches-for-claim.test.cjs', "// await fetch('/git/refs/claims/12345');\n");

const DRIVER = `
import importlib.util, json, os

SWEEP = ${JSON.stringify(SWEEP)}
ROOT = ${JSON.stringify(scratch)}
spec = importlib.util.spec_from_file_location('sweep_guards', SWEEP)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
out['has_functions'] = hasattr(m, 'tree_needed') and hasattr(m, 'split_by_tree')
if out['has_functions']:
    out['declared_exclusive'] = m.tree_needed(os.path.join(ROOT, 'tests', 'declared-exclusive.test.cjs'))
    out['declared_shared'] = m.tree_needed(os.path.join(ROOT, 'tests', 'declared-shared.test.cjs'))
    out['plain'] = m.tree_needed(os.path.join(ROOT, 'tests', 'plain.test.cjs'))
    out['main'] = m.tree_needed(os.path.join(ROOT, 'tests', 'reaches-for-main.test.cjs'))
    out['lock'] = m.tree_needed(os.path.join(ROOT, 'tests', 'reaches-for-lock.test.cjs'))
    out['claim'] = m.tree_needed(os.path.join(ROOT, 'tests', 'reaches-for-claim.test.cjs'))
    names = ['plain.test.cjs', 'declared-exclusive.test.cjs', 'reaches-for-lock.test.cjs', 'declared-shared.test.cjs']
    runnable, exclusive = m.split_by_tree(ROOT, names)
    out['runnable'] = runnable
    out['exclusive'] = exclusive
    out['partition'] = sorted(runnable + exclusive) == sorted(names)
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

assert.equal(r.has_functions, true, 'tree_needed and split_by_tree exist, so the split is one function a guard can drive');
assert.equal(r.declared_exclusive, 'exclusive', 'a declaration of exclusive is honoured');
assert.equal(r.declared_shared, 'shared', 'a declaration of shared wins over what the guard mentions: ' + r.declared_shared);
assert.equal(r.plain, 'shared', 'an ordinary guard is shared');
assert.equal(r.main, 'exclusive', 'a guard that moves refs/heads/main needs the tree to itself');
assert.equal(r.lock, 'exclusive', 'a guard that takes the lock needs the tree to itself');
assert.equal(r.claim, 'exclusive', 'a guard that writes a claim needs the tree to itself');
assert.deepEqual(r.runnable, ['plain.test.cjs', 'declared-shared.test.cjs'], 'the runnable list keeps its order: ' + JSON.stringify(r.runnable));
assert.deepEqual(r.exclusive, ['declared-exclusive.test.cjs', 'reaches-for-lock.test.cjs'], 'the exclusive list keeps its order: ' + JSON.stringify(r.exclusive));
assert.equal(r.partition, true, 'every guard lands in exactly one list');

fs.rmSync(scratch, { recursive: true, force: true });
console.log('round 12893: a guard that needs the whole tree says so, and the sweep names it instead of calling it red');
