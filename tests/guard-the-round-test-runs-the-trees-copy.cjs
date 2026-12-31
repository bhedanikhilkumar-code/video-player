// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and the ordering item: the round's own test runs on the tree the prep produced.
// A landing re-execs into origin/main's land.py when the tree's copy differs, so a guard that drives this CLI proved origin/main's
// behaviour and a tooling round could not guard its own change. The round's tests now run with VP_LAND_REEXEC=1, and every place
// the round's test runs goes through the same rule.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');

const probe = `
import importlib.util, os
p = os.path.join('tests', 'fixtures', 'round-test-env.py')
spec = importlib.util.spec_from_file_location('rte', p)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
base = {'PATH': '/bin', 'VP_LAND_REEXEC': '0'}
out = m.round_test_env(base)
assert out['VP_LAND_REEXEC'] == '1', 'the round test must drive the copy in this tree, not the one on main: %r' % (out,)
assert out['PATH'] == '/bin', 'the landing env is carried, not replaced: %r' % (out,)
assert base['VP_LAND_REEXEC'] == '0', 'the caller env must not be changed: %r' % (base,)
assert m.round_test_env(None)['VP_LAND_REEXEC'] == '1', 'a test with no env at all still runs the copy in this tree'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the round-test env rule must load and answer');

// And every place the round's own test runs asks that rule, so the next reader of land.py cannot add a bare run.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8').split('\n');
let seen = 0;
src.forEach((line, i) => {
  if (!line.includes("subprocess.run(['node',")) return;
  const m = /subprocess\.run\(\['node', ([^,\]]+)\]/.exec(line);
  if (!m) return;
  const arg = m[1].trim();
  if (!['t', 'test', '_t'].includes(arg)) return;
  seen += 1;
  const window = src.slice(i, i + 3).join(' ');
  assert.ok(window.includes('round_test_env_for'),
    'the round test ' + arg + ' must run with the env that runs this tree: ' + line.trim());
});
assert.ok(seen >= 4, 'the round test runs in at least four places (first run, stale re-apply, both in-lock re-tests): ' + seen);
console.log('ok - the round test runs on the tree the prep produced');
