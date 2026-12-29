// GUARD-BUDGET: 20 s - one python driver, and it finishes in about 1 s.
//
// Round 12843 (w4): a stack built from the working tree is allowed, and a stack built from preps still refuses a dirty tree.
//
// w19's first lane stack hit three gates that could not all hold: a stack must carry a prep, --no-prep means built from
// the tree, and the stack path refused a tree carrying the very files the stack was made of - naming them. Every lane
// builds from the tree, so no lane could stack. The check is driven here on real `git status --porcelain` text, with the
// cases that must still be refused beside the one that is now allowed, because a clean check that stops refusing is worse
// than one that refuses too much.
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

status = ' M tests/round1-a.test.cjs\\n M tests/round2-b.test.cjs\\n M scripts/land.py\\n?? notes.txt\\n'
from_tree = [
    {'files': ['tests/round1-a.test.cjs'], 'delete': []},
    {'files': ['tests/round2-b.test.cjs'], 'delete': []},
]
with_prep = [
    {'files': ['tests/round1-a.test.cjs'], 'prep': 'python3 prep-a.py'},
    {'files': ['tests/round2-b.test.cjs'], 'prep': 'python3 prep-b.py'},
]
out = {}
out['own_from_tree'] = sorted(land.stack_own_paths(from_tree))
out['own_with_prep'] = sorted(land.stack_own_paths(with_prep))
out['dirt_from_tree'] = land.stack_dirt(status, rounds=from_tree)
out['dirt_with_prep'] = land.stack_dirt(status, rounds=with_prep)
out['dirt_no_rounds'] = land.stack_dirt(status)
out['dirt_only_own'] = land.stack_dirt(' M tests/round1-a.test.cjs\\n M tests/round2-b.test.cjs\\n', rounds=from_tree)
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

// the paths a stack is made of, only when it is built from the tree
assert.deepEqual(r.own_from_tree, ['tests/round1-a.test.cjs', 'tests/round2-b.test.cjs'],
  'a stack with no preps owns its rounds files: ' + JSON.stringify(r.own_from_tree));
assert.deepEqual(r.own_with_prep, [], 'a stack whose rounds carry preps owns nothing: the tree is not what lands: ' + JSON.stringify(r.own_with_prep));

// the cases that must still be refused: a file no round names, and any dirty tree when a round carries a prep
assert.ok(r.dirt_from_tree.some((l) => l.includes('scripts/land.py')), 'a dirty file the stack does not own is still dirt: ' + JSON.stringify(r.dirt_from_tree));
assert.ok(r.dirt_from_tree.some((l) => l.includes('notes.txt')), 'an untracked file the stack does not own is still dirt: ' + JSON.stringify(r.dirt_from_tree));
assert.ok(!r.dirt_from_tree.some((l) => l.includes('round1-a')), 'the stacks own file is not dirt: ' + JSON.stringify(r.dirt_from_tree));
assert.ok(r.dirt_with_prep.some((l) => l.includes('round1-a')), 'with a prep on the round, its dirty file is dirt again: ' + JSON.stringify(r.dirt_with_prep));
assert.ok(r.dirt_no_rounds.some((l) => l.includes('round1-a')), 'with no rounds named, nothing is exempt: ' + JSON.stringify(r.dirt_no_rounds));

// and a tree whose only changes are the stack's own is clean, which is the case w19 could not reach
assert.deepEqual(r.dirt_only_own, [], 'a tree carrying only the stacks own work is clean: ' + JSON.stringify(r.dirt_only_own));

console.log('round 12843: a stack built from the working tree is allowed, and a prepared one still refuses a dirty tree');
