// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and w12: a docs-only round could not land while the fleet moved.
// Every landing writes its own row into rounds/NUMBERS.md inside the lock, from the tip it commits on - so a prep's declaration for the
// ledger is stale within seconds, and the stale-base check refused the docs round for it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('landing_owned_paths(root)'),
  'the stale-base check must know which files the landing writes itself');
assert.match(src, /revert_refusal\(root, base, \{k: v for k, v in \(declared or \{\}\)\.items\(\) if k not in _owned\}\)/,
  'and the ledger is filtered out of the declarations it asks about');
assert.ok(src.includes("_rule_fixture(root, 'landing-owned-files.py')"),
  'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os
spec = importlib.util.spec_from_file_location('lo', os.path.join('tests', 'fixtures', 'landing-owned-files.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert m.landing_owned(['rounds/NUMBERS.md', 'index.html', './rounds/NUMBERS.md']) == {'rounds/NUMBERS.md'}, 'the ledger is the landing\\'s own file'
assert m.not_landing_owned(['rounds/NUMBERS.md', 'index.html', 'scripts/land.py']) == ['index.html', 'scripts/land.py'], 'every other file is still asked'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a landing-owned file is not a stale base');
