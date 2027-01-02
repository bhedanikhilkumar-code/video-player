// GUARD-BUDGET: 15 s - one python driver, and it finishes in about 1 s.
//
// Round 12847 (w4): the merge line carries what a killed call needs to finish.
//
// The line printed the moment a merge returns is the only thing a cut call leaves behind. Round 11277 fixed it to carry
// the pull request and the --resume command after two landings were killed at the wall after merging and the lane had
// nothing to resume with. Nothing has held that shape since. This drives the line for a single round and for a stack,
// because a stack's proof has to name every round or a lane cannot prove the commit it is missing.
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
base = 'a' * 40
commit = 'b' * 40
merge = 'c' * 40
r1 = 'd' * 40
r2 = 'e' * 40
out = {}
out['single'] = land.merge_line(base, commit, merge, 5003, [])
out['stack'] = land.merge_line(base, r2, merge, 5003, [r1, r2])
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

const base = 'a'.repeat(40), commit = 'b'.repeat(40), merge = 'c'.repeat(40), r1 = 'd'.repeat(40), r2 = 'e'.repeat(40);
assert.ok(r.single.startsWith('land: MERGED PR #5003 '), 'the line names the pull request: ' + r.single);
assert.ok(r.single.includes('base=' + base), 'and the base it was built on: ' + r.single);
assert.ok(r.single.includes('commit=' + commit), 'and the commit: ' + r.single);
assert.ok(r.single.includes('merge=' + merge), 'and the merge: ' + r.single);
assert.ok(r.single.includes('--resume 5003'), 'and the command that finishes a cut call: ' + r.single);
assert.ok(r.single.includes('git cat-file -t ' + commit), 'and the proof for its commit: ' + r.single);
assert.ok(r.single.includes('git merge-base --is-ancestor ' + commit + ' origin/main'), 'including the ancestor check: ' + r.single);

// a stack proves every round it landed, not only the tip
assert.ok(r.stack.includes('git cat-file -t ' + r1), 'a stack proves its first round: ' + r.stack);
assert.ok(r.stack.includes('git cat-file -t ' + r2), 'and its second: ' + r.stack);
assert.equal(r.stack.split('git cat-file -t ').length - 1, 2, 'and exactly the rounds it landed: ' + r.stack);
// Round 17382 (w13): the `|| true` on the end made this assert true whatever the stack held - it could not fail.
assert.ok(!r.stack.includes('commit=' + r2 + ' -'), 'the tip is still the commit field: ' + r.stack);

console.log('round 12847: the merge line carries what a killed call needs to finish');
