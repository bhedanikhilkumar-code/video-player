// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w24's 15400: the re-apply must take its deletions from the plan, not the command line.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

assert m.adopted_delete_list({'delete': ['app-1.bbbb.js']}) == ['app-1.bbbb.js'], 'the plan list is the list'
assert m.adopted_delete_list({'delete': None}) == [], 'a plan with no delete line deletes nothing, whatever the command line said'
assert m.adopted_delete_list({}) == [], 'and a plan without the key is the same fact'
assert m.adopted_delete_list(None) == [], 'a missing plan is not a crash'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the re-apply takes its deletions from the plan');
