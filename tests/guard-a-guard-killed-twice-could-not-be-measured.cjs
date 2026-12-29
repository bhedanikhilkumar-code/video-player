// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10's 15418: a guard killed at its budget gets one retry at double, and then it is a hole.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

assert m.guard_retry_budget(120) == 240.0, 'the retry is double the budget: %r' % (m.guard_retry_budget(120),)
assert m.guard_retry_budget(500) == m.GUARD_RETRY_CAP, 'and never past the cap: %r' % (m.guard_retry_budget(500),)
assert m.guard_retry_budget(None) is None and m.guard_retry_budget(0) is None, 'a guard with no budget gets no retry'

calls = []
def killed(path, root, seconds, env=None):
    calls.append(seconds)
    return (None, 1.0)
m.run_guard = killed
code, took, measured = m.run_guard_with_retry('tests/x.test.cjs', '.', 10)
assert calls == [10, 20.0], 'a killed guard is retried once at double: %r' % (calls,)
assert code is None and measured is False, 'killed twice is a hole, and it says so: %r %r' % (code, measured)

calls.clear()
def passes_second(path, root, seconds, env=None):
    calls.append(seconds)
    return (None, 1.0) if len(calls) == 1 else (0, 2.0)
m.run_guard = passes_second
code, took, measured = m.run_guard_with_retry('tests/x.test.cjs', '.', 10)
assert code == 0 and measured is True, 'a guard that passes on the retry is measured: %r %r' % (code, measured)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a guard killed twice could not be measured');
