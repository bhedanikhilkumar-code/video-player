// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and w10: a bundle's name is its content hash, so a re-apply onto a moved base renames it - and the check
// that refuses "another round's plan" compared the two file lists literally, refusing every bundle round as another round's work.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(!src.includes('_missing = [f for f in _round_files if f not in set(args.files or ())]'),
  'the plan must not be compared by bundle NAME: a re-apply renames the bundle and the plan is still this round\'s');
assert.ok(src.includes('_missing = missing_round_files(root, _round_files, args.files, args.delete)'),
  'the comparison asks the bundle-name rule');
assert.ok(src.includes("_rule_fixture(root, 'bundle-names.py')"),
  'and the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os
spec = importlib.util.spec_from_file_location('bn', os.path.join('tests', 'fixtures', 'bundle-names.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
round_files = ['index.html', 'scripts/bundles.manifest', 'app-1.aaaa1111.js', 'tests/round-x.cjs']
same_slot = ['index.html', 'scripts/bundles.manifest', 'app-1.bbbb2222.js', 'tests/round-x.cjs']
assert m.missing_round_files(round_files, same_slot) == [], 'a renamed bundle is the same slot, so the plan is this round: %r' % (
    m.missing_round_files(round_files, same_slot),)
dropped = ['index.html', 'scripts/bundles.manifest', 'app-1.bbbb2222.js']
assert m.missing_round_files(round_files, dropped) == ['tests/round-x.cjs'], 'a test the plan dropped is missing: %r' % (
    m.missing_round_files(round_files, dropped),)
no_bundle = ['index.html', 'scripts/bundles.manifest', 'tests/round-x.cjs']
assert m.missing_round_files(round_files, no_bundle) == ['app-1'], 'a slot the plan carries no bundle for is missing: %r' % (
    m.missing_round_files(round_files, no_bundle),)
two = ['index.html', 'scripts/bundles.manifest', 'app-1.bbbb2222.js', 'app-1.cccc3333.js', 'tests/round-x.cjs']
out = m.missing_round_files(round_files, two)
assert len(out) == 1 and out[0].startswith('app-1 carries 2 bundles'), 'two bundles in one slot is the stale one beside the new one: %r' % (out,)
# but a bundle the plan retires by name is not a second bundle: a re-apply inside the lock leaves the base's one in the tree while the plan
# carries its deletion, and that is the plan being right, not another round's.
out = m.missing_round_files(round_files, two, ['app-1.bbbb2222.js'])
assert out == [], 'a retired bundle is not a second bundle in the slot: %r' % (out,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the plan is this round\'s whatever the bundle is called');
