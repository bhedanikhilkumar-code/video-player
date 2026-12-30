// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main: a --from-gate finish whose tree has moved must re-apply, not refuse.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

base, refusal = m.base_after_gate_mismatch('tipsha', 'basesha', 'report.json', True)
assert base == 'tipsha' and refusal is None, 'a finish with a prep adopts the tree it is on: %r %r' % (base, refusal)

base, refusal = m.base_after_gate_mismatch('tipsha', 'basesha', 'report.json', False)
assert base is None and 'not at the base this landing was written against' in refusal, 'a finish with no prep still refuses: %r' % (refusal,)

base, refusal = m.base_after_gate_mismatch('tipsha', 'basesha', None, True)
assert base is None and refusal, 'an ordinary landing is unchanged by this: %r %r' % (base, refusal)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a moved finish re-applies');
