// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w21's 15421: a dropped deletion must take its absent declaration with it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, tempfile, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

d = tempfile.mkdtemp(prefix='guard-drop-decl-')
module = os.path.join(d, 'module.py')
open(module, 'w').write(
    'BASEFILE_0 = "scripts/land.py aaaa"\\n'
    'WHOLEFILE_1 = "app-2.dce7af0ea7.js bbbb absent"\\n'
    'WHOLEFILE_2 = "app-1.keepme.js cccc absent"\\n')

gone = m.drop_absent_declarations(module, ['app-2.dce7af0ea7.js'], say=False)
assert gone == ['app-2.dce7af0ea7.js'], 'the dropped path must be reported: %r' % (gone,)
text = open(module).read()
assert 'app-2.dce7af0ea7.js' not in text, 'its absent declaration must be gone: %r' % (text,)
assert 'app-1.keepme.js' in text, 'another deletion in the same module must stay: %r' % (text,)
assert 'BASEFILE_0' in text, 'and nothing else in the module changes: %r' % (text,)

assert m.drop_absent_declarations(module, ['not-in-module.js'], say=False) == [], 'a path the module does not declare changes nothing'
assert m.drop_absent_declarations(os.path.join(d, 'missing.py'), ['x.js'], say=False) == [], 'an unreadable module is left alone'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a dropped deletion takes its declaration with it');
