// Round 13589 (w4): land.py measures the tree the prep produced, not the list it printed.
//
// .github/workflows/ci.yml was named in four landings today (13515, 13569, both 13571 attempts, 13581) and carried by none of
// them, while every other file in those rounds landed. A path can only go missing from the prep's printed "files" line or from
// --files, so land.py never saw it - which is why its post-commit check passed: it compared the commit to a list that already
// lacked the file. This drives the reading that cannot be short: `git status --porcelain` on the prepared tree.
//
// Red-first: on the base the functions do not exist. The cases that must ACCEPT are here too - a manifest that carries
// everything the tree changed, and a bytecode cache, which is not a change a landing can carry.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-treecheck-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, '.github', 'workflows'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
const git = (...args) => spawnSync('git', args, { cwd: tmp, encoding: 'utf8' });
git('init', '-q');
git('-c', 'user.email=a@b', '-c', 'user.name=a', 'add', '-A');
fs.writeFileSync(path.join(tmp, 'tests', 'kept.test.cjs'), '// base\n');
fs.writeFileSync(path.join(tmp, '.github', 'workflows', 'ci.yml'), 'on: push\n');
git('-c', 'user.email=a@b', '-c', 'user.name=a', 'add', '-A');
git('-c', 'user.email=a@b', '-c', 'user.name=a', 'commit', '-q', '-m', 'base');
// what a prep does: change a tracked dotfile, add a test, and leave a bytecode cache behind
fs.writeFileSync(path.join(tmp, '.github', 'workflows', 'ci.yml'), 'on: pull_request\n');
fs.writeFileSync(path.join(tmp, 'tests', 'kept.test.cjs'), '// changed\n');
fs.mkdirSync(path.join(tmp, 'scripts', '__pycache__'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'scripts', '__pycache__', 'land.cpython-311.pyc'), 'x');

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
changed = m.tree_changes(${JSON.stringify(tmp)})
out = {
    'changed': changed,
    'missing': m.changed_but_not_carried(changed, ['tests/kept.test.cjs'], []),
    'none': m.changed_but_not_carried(changed, changed, []),
    'said': m.tree_missing_sentence(['.github/workflows/ci.yml'], ['scripts/patch-1.py']),
}
print('PROBE' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + (run.stderr || '').slice(0, 900));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 400) + (run.stderr || '').slice(0, 400));
const out = JSON.parse(line.slice(5));

// 1. The tree's own changed set includes the dotfile - the path four landings dropped.
assert.ok(out.changed.includes('.github/workflows/ci.yml'), 'the tree reports the dotfile it changed: '
  + JSON.stringify(out.changed));
assert.ok(out.changed.includes('tests/kept.test.cjs'), 'and the tracked test it changed: ' + JSON.stringify(out.changed));

// 2. A manifest that omits it leaves it missing, by name.
assert.deepEqual(out.missing, ['.github/workflows/ci.yml'], 'the manifest that drops the dotfile is caught: '
  + JSON.stringify(out.missing));

// 3. A manifest that carries everything the tree changed is not refused - the case that must accept.
assert.deepEqual(out.none, [], 'a manifest that carries the tree is not refused: ' + JSON.stringify(out.none));

// 4. A bytecode cache is not a change a landing can carry, so it is not in the changed set at all.
assert.ok(!out.changed.some((p) => p.includes('__pycache__')), 'a bytecode cache is not a landing change: '
  + JSON.stringify(out.changed));

// 5. The refusal says what happened and what to do.
assert.match(out.said, /does not carry/, 'the refusal says the manifest does not carry it: ' + out.said);
assert.match(out.said, /\.github\/workflows\/ci\.yml/, 'and names the path: ' + out.said);
assert.match(out.said, /Print every path the round writes/, 'and says how to fix it: ' + out.said);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a manifest that omits a path the tree changed refuses, and names it');
