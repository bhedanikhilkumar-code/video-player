// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w4's kit18: a re-apply onto a newer tip is not "behind".
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

m._REAPPLY_BEHIND = None
m.move_touches_ours = lambda *a, **k: False

# The prep applies onto a tip NEWER than the one this call read before it ran: that is a re-apply, not a base it missed.
def run_prep_newer():
    return {'base': 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'files': ['scripts/land.py'], 'delete': [], 'patch': []}
out, spent = m.reprep_if_base_moved('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                                    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
                                    run_prep_newer, lambda plan: None, say=lambda *a, **k: None,
                                    move_tree=lambda tip: None, tip_now=lambda: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb')
assert out == 're-prepped', 'a plan on the tip as it is now is a re-apply: %r' % (out,)

# A plan on a base that is neither is behind, and the pair it compared is kept for the sentence.
def run_prep_old():
    return {'base': 'cccccccccccccccccccccccccccccccccccccccc', 'files': [], 'delete': [], 'patch': []}
out, spent = m.reprep_if_base_moved('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                                    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
                                    run_prep_old, lambda plan: None, say=lambda *a, **k: None,
                                    move_tree=lambda tip: None, tip_now=lambda: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb')
assert out == 'behind', 'a plan on a base that is neither the tip nor newer is behind: %r' % (out,)
assert m._REAPPLY_BEHIND and m._REAPPLY_BEHIND[0].startswith('cccc') and m._REAPPLY_BEHIND[1].startswith('bbbb'), \\
    'the sentence must name the pair it compared: %r' % (m._REAPPLY_BEHIND,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the re-apply compares the base it used');
