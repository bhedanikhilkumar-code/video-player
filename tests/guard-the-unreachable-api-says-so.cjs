// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w3's report: when the API cannot be reached, the landing must say so instead of raising a bare traceback.
//
// api() caught URLError first and re-raised, so the sentence written for exactly that case - "the GitHub API could not be reached from this
// box" - could never print, and a runner reading the log saw a traceback instead of the one line telling it to stop and report.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

const probe = `
import contextlib, io, os, types, urllib.error

m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

# No stub, and no real waiting: the failure and the sentence are what is under test.
os.environ.pop('VP_LAND_API_STUB', None)
m.time.sleep = lambda *a, **k: None

def boom(*a, **k):
    raise urllib.error.URLError('no route to host')
m.urllib.request.urlopen = boom

err = io.StringIO()
try:
    with contextlib.redirect_stderr(err):
        m.api('GET', '/repos/x/y', tok='t')
except urllib.error.URLError:
    pass
else:
    raise AssertionError('an unreachable API must still raise after saying so')

said = err.getvalue()
assert 'the GitHub API could not be reached from this box' in said, \\
    'the landing must say the API is unreachable, not raise a bare traceback: %r' % (said[-300:],)
assert 'no route to host' in said, 'and it must carry the reason git gave: %r' % (said[-300:],)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - an unreachable API says so');
