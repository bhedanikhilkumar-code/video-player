// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10's 15418: a landing that takes its list from the prep must not be None where a list is read.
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
a = A(); a.files = None; a.files_from_prep = True
m.normalise_files_from_prep(a)
assert a.files == [], 'a prep-sourced list must be an empty list, not None: %r' % (a.files,)
len(a.files); ', '.join(a.files); set(a.files + [])

b = A(); b.files = ['index.html']; b.files_from_prep = True
m.normalise_files_from_prep(b)
assert b.files == ['index.html'], 'a list that was named must be left alone: %r' % (b.files,)

c = A(); c.files = None; c.files_from_prep = False
m.normalise_files_from_prep(c)
assert c.files is None, 'a landing without the flag is unchanged: %r' % (c.files,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the prep file list is never None');
