// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and seven lanes' parked bundle rounds: the re-apply must never compare against a plan the round does not carry.
//
// Measured on round 15413: the in-lock prep never ran, yet the landing reached the re-prepped branch and refused it for round 15392's
// files. A plan naming a path the round's module never mentions is not this round's plan, and the landing must say so instead of
// comparing the tree against it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fixture = path.join(root, 'tests', 'fixtures', 'plan-identity.py');
assert.ok(fs.existsSync(fixture),
  'the plan-identity rule must be a committed module at tests/fixtures/plan-identity.py, so the landing and its guard run the same code');

const probe = `
import importlib.util, os, tempfile

spec = importlib.util.spec_from_file_location('plan_identity', 'tests/fixtures/plan-identity.py')
pi = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pi)

d = tempfile.mkdtemp(prefix='guard-plan-identity-')
module = os.path.join(d, 'module.py')
open(module, 'w').write('BASEFILE_0 = "scripts/land.py aaaa"\\nWHOLEFILE_1 = "tests/fixtures/delete-set.py bbbb absent"\\n')

# This round's own plan: every path is in the module.
assert pi.files_the_module_does_not_name(module, ['scripts/land.py', 'tests/fixtures/delete-set.py']) == [], \\
    'a plan the module carries must be accepted'

# Another round's plan: the module never mentions the bundle files.
stray = pi.files_the_module_does_not_name(module, ['scripts/land.py', 'scripts/smoke-load.cjs', 'tests/guard-a-load-clock-x.cjs'])
assert stray == ['scripts/smoke-load.cjs', 'tests/guard-a-load-clock-x.cjs'], \\
    'a plan naming paths the module never mentions must be reported as not this round\\'s: %r' % (stray,)

# Another round's plan can carry a module that agrees with itself, so the round's own files are the constant.
assert pi.plan_misses_round_files(['scripts/smoke-load.cjs', 'tests/guard-a-load-clock-x.cjs'],
                                  ['scripts/land.py', 'tests/fixtures/plan-identity.py']) == \
    ['scripts/land.py', 'tests/fixtures/plan-identity.py'], 'a plan that does not carry this round\\'s files must be reported'
assert pi.plan_misses_round_files(['scripts/land.py', 'tests/fixtures/plan-identity.py'],
                                  ['scripts/land.py']) == [], 'a plan that carries them all must be accepted'

# A module that cannot be read is not evidence about the plan.
assert pi.files_the_module_does_not_name(os.path.join(d, 'nope.py'), ['scripts/land.py']) == [], \\
    'an unreadable module must not accuse the plan'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the re-apply refuses a plan the module does not carry');
