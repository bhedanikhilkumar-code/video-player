// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main: a bare "Round N" title must not become the merge subject.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

bare = 'Round 15468'
full = 'Round 15468: land: the re-apply prep hears the original base'
got = m.pr_title_for(bare, None, fallback_text=full)
assert got == full, 'a title that names only the round must take the message subject: %r' % (got,)
got = m.pr_title_for(full, None, fallback_text=bare)
assert got == full, 'a real title must be left alone: %r' % (got,)
got = m.pr_title_for('Round 15468:', None, fallback_text='Round 15468: something real')
assert got == 'Round 15468: something real', 'a colon with nothing after it is still only the round: %r' % (got,)
got = m.pr_title_for(bare, None, fallback_text=bare)
assert got == bare, 'with nothing better to use the bare title stands rather than becoming empty: %r' % (got,)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a bare round title takes the message subject');
