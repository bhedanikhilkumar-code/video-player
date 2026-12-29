// GUARD-BUDGET: 15 s - one python driver, no network, and it finishes in about 1 s.
//
// Round 12890 (w4): a guard that runs out of its own budget does not block a landing that does not edit it.
//
// w13's landing was refused at 23:44 on a box at one CPU with forty zombies: guards that name a touched file were killed at
// their own budget, re-run alone, and two were killed again - and that blocked the landing. After a restart the same gate
// passed in 25.8 s including the sweep. The guard proved nothing about that round; it proved the box was busy.
//
// The rule already exists for a guard that is red on the base (round 8512): it is named and does not block unless the
// landing edits it. This holds the same rule for the over-budget case, and holds the part that must not change - a guard the
// landing itself edits still blocks, because a check the round changed has to run.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['has_function'] = hasattr(land, 'over_budget_blockers')

if out['has_function']:
    over = [('tests/round11111-a.test.cjs', 31.2), ('scripts/ci-static.test.cjs', 44.0)]
    # 1. a guard the landing does not edit: named, not blocking
    out['other'] = [rel for rel, _ in land.over_budget_blockers(over, ['scripts/land.py', 'docs/lane-notes/x.md'])]
    # 2. a guard the landing edits: blocking, even beside one it does not
    out['edited'] = [rel for rel, _ in land.over_budget_blockers(over, ['scripts/ci-static.test.cjs'])]
    # 3. nothing over budget: nothing blocks
    out['none'] = land.over_budget_blockers([], ['scripts/ci-static.test.cjs'])
    # 4. the path is compared the way the rest of the file compares paths, so a leading ./ is the same file
    out['normpath'] = [rel for rel, _ in land.over_budget_blockers([('./scripts/ci-static.test.cjs', 40.0)], ['scripts/ci-static.test.cjs'])]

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

assert.equal(r.has_function, true, 'over_budget_blockers exists, so the decision is one function a guard can drive');
assert.deepEqual(r.other, [], 'a guard the landing does not edit does not block: ' + JSON.stringify(r.other));
assert.deepEqual(r.edited, ['scripts/ci-static.test.cjs'], 'a guard the landing edits still blocks: ' + JSON.stringify(r.edited));
assert.deepEqual(r.none, [], 'nothing over budget blocks nothing');
assert.deepEqual(r.normpath, ['./scripts/ci-static.test.cjs'], 'paths are compared as the rest of the file compares them: ' + JSON.stringify(r.normpath));

console.log('round 12890: an over-budget guard blocks only the landing that edits it');
