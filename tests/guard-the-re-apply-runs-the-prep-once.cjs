// GUARD-BUDGET: 60 s
// Round 15536 (w13): the re-apply runs the prep once, and the prep it runs is given the base the round was written against.
// 15535 left a second call after the try/finally that clears _REAPPLY_ORIGINAL_BASE, so the plan the re-apply adopted came from a
// prep that never saw that base - the base the delete set is computed from - and the prep ran twice while the lock was held.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

BASE = 'a' * 40
TIP = 'b' * 40
seen = []
def run_prep():
    seen.append(m.__dict__.get('_REAPPLY_ORIGINAL_BASE'))
    return {'base': TIP, 'files': ['scripts/land.py'], 'delete': [], 'patch': []}

adopted = []
out, spent = m.reprep_if_base_moved(BASE, TIP, run_prep, lambda plan: adopted.append(plan), say=lambda *a, **k: None,
                                    move_tree=lambda tip: None, tip_now=lambda: TIP)
assert out == 're-prepped', 'a re-apply onto the tip is a re-apply: %r' % (out,)
assert len(seen) == 1, ('the re-apply ran the prep %d times; it must run it once, or the plan it adopts comes from a prep '
                        'that did not see the base the round was written against' % len(seen))
assert seen[0] == BASE, 'the prep that runs must be given the base the round was written against, not %r' % (seen[0],)
assert adopted and adopted[0]['base'] == TIP, 'the plan the re-apply adopts is the one that prep printed: %r' % (adopted,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the re-apply runs the prep once, on the base the round was written against');
