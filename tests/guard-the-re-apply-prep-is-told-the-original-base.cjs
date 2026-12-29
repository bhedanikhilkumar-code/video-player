// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10/w24/w21: the prep inside the lock must be told the base the round was prepared on.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)
m.main_tip = lambda tok: 'tipsha'

env = m.prep_env('Round 1: x', 'Round 1: x')
assert 'VP_REAPPLY_BASE' not in env, 'an ordinary prep must not be told a re-apply base it does not have: %r' % (env.get('VP_REAPPLY_BASE'),)

m._REAPPLY_ORIGINAL_BASE = 'originalbase'
env = m.prep_env('Round 1: x', 'Round 1: x')
assert env.get('VP_REAPPLY_BASE') == 'originalbase', 'the re-apply prep must be told the base the round was prepared on: %r' % (env.get('VP_REAPPLY_BASE'),)
assert env.get('VP_BASE') == 'tipsha', 'and it still hears the tip it is being applied to: %r' % (env.get('VP_BASE'),)

m._REAPPLY_ORIGINAL_BASE = None
assert 'VP_REAPPLY_BASE' not in m.prep_env('Round 1: x', 'Round 1: x'), 'the value must not survive the re-apply'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the re-apply prep is told the original base');
