// GUARD-BUDGET: 60 s
// Round 153xx (w13), URGENT: a missing delete-set rule must degrade, not raise.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import io, contextlib, os, tempfile, types
tooling = tempfile.mkdtemp(prefix='land-tooling-guard-')
m = types.ModuleType('land')
m.__file__ = os.path.join(tooling, 'land.py')
exec(compile(open(os.path.join(os.getcwd(), 'scripts', 'land.py'), encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

bare = tempfile.mkdtemp(prefix='guard-no-rules-')
said = io.StringIO()
with contextlib.redirect_stdout(said):
    got = m.carry_declared_deletions(bare, 'deadbeef', [], ['app-1.aaaa.js'], say=True)
assert got == ['app-1.aaaa.js'], 'a missing rule must pass the plan list through: %r' % (got,)
assert 'delete-set rule is not in this tree' in said.getvalue(), 'and it must say so: %r' % (said.getvalue()[-200:],)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a missing delete rule degrades instead of raising');
