// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10's 15418: a bundle round must be able to take its file list from the prep.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

class A: pass
def args(**kw):
    a = A()
    a.from_gate = None
    a.round = None
    a.files_from_prep = False
    a.prep = None
    for k, v in kw.items():
        setattr(a, k, v)
    return a

plain = m.required_flags(args())
assert 'files' in plain, 'a landing that names no prep still has to name its files: %r' % (plain,)

from_prep = m.required_flags(args(files_from_prep=True, prep='sh /tmp/prep.sh'))
assert 'files' not in from_prep, 'a landing that takes its list from the prep must not be told to name it: %r' % (from_prep,)
assert 'branch' in from_prep and 'base' in from_prep and 'message_file' in from_prep, 'everything else stays required: %r' % (from_prep,)

gate = m.required_flags(args(from_gate='report.json'))
assert 'files' not in gate and 'branch' not in gate, 'a --from-gate finish reads the report as before: %r' % (gate,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the file list can come from the prep');
